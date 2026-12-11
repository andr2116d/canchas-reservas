import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import {
  fechaEnLima,
  sumarAFecha,
} from '../../../compartido/dominio/momento-en-lima';
import type { AvisarUseCase } from '../../avisos/api-avisos';
import { avisoDePlazo } from '../dominio/aviso-de-plazo';
import type { HojaRepository } from '../dominio/hoja.repository';

// Una semana cubre de sobra los 3 días hábiles del aviso, aunque haya un fin de semana en medio.
const DIAS_A_REVISAR = 7;

interface Dependencias {
  hojas: Pick<HojaRepository, 'sinResponderHasta'>;
  avisos: Pick<AvisarUseCase, 'alRolUnaVez'>;
  reloj: Reloj;
}

/**
 * Avisa a administración de cada hoja sin responder que está por vencer o ya venció, para que
 * no pase el plazo de 15 días hábiles. La base deja un solo aviso de cada tipo por hoja y cuenta.
 */
export class AvisarPlazosDeHojasUseCase {
  constructor(private readonly d: Dependencias) {}

  async ejecutar(): Promise<void> {
    const hoy = fechaEnLima(this.d.reloj.ahora());
    const hojas = await this.d.hojas.sinResponderHasta(
      sumarAFecha(hoy, { dias: DIAS_A_REVISAR }),
    );
    for (const { numero, fechaLimite } of hojas) {
      const tipo = avisoDePlazo(fechaLimite, hoy);
      if (tipo) await this.d.avisos.alRolUnaVez('ADMINISTRADOR', tipo, numero);
    }
  }
}
