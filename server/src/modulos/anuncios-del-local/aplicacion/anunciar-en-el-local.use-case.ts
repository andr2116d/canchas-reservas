import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { fechaEnLima } from '../../../compartido/dominio/momento-en-lima';
import { turnoContiguo, type ConsultarDisponibilidadUseCase } from '../../disponibilidad/api-disponibilidad';
import { anunciosQueTocan } from '../dominio/anuncios-del-turno';
import { textoDelAnuncio } from '../dominio/texto-del-anuncio';
import type { AltavozDelLocal } from './altavoz-del-local.port';
import type {
  AnunciosDelLocal,
  TurnoConSusDatos,
} from './anuncios-del-local.port';

/**
 * Dice en el local lo que pasa con cada reserva: la reserva nueva, la llegada, el inicio, el aviso
 * del final y el final. Cada anuncio tiene su clave: se dice una vez y se reintenta si falla.
 */
export class AnunciarEnElLocalUseCase {
  constructor(
    private readonly anuncios: AnunciosDelLocal,
    private readonly altavoz: AltavozDelLocal,
    private readonly reloj: Reloj,
    private readonly mapa: Pick<ConsultarDisponibilidadUseCase, 'ejecutar'>,
  ) {}

  async ejecutar(): Promise<void> {
    if (!this.altavoz.encendido) return;
    const ahora = this.reloj.ahora();
    const turnos = await this.anuncios.turnosRecientes(ahora);
    for (const turno of turnos) await this.anunciarTurno(turno, ahora);
  }

  private async anunciarTurno(turno: TurnoConSusDatos, ahora: Date) {
    for (const tipo of anunciosQueTocan(turno, ahora)) {
      const clave = tipo === 'FIN_CERCANO' || tipo === 'FIN_DEL_TURNO'
        ? `${tipo}:${turno.codigo}:${turno.fin.toISOString()}`
        : `${tipo}:${turno.codigo}`;
      if (!(await this.anuncios.reclamar(clave, ahora))) continue;
      const texto = textoDelAnuncio(tipo, {
        nombre: turno.nombre,
        cancha: turno.cancha,
        inicio: turno.inicio,
        porPagar: turno.estado === 'PENDIENTE_DE_PAGO',
        puedeContinuar: tipo === 'FIN_CERCANO' && turno.estado === 'EN_JUEGO' &&
          await this.hayOtroTurnoLibre(turno, ahora),
        ahora,
      });
      const resultado = await this.altavoz.anunciar(texto).then(
        () => 'ENVIADO' as const,
        () => 'FALLIDO' as const,
      );
      await this.anuncios.marcar(clave, resultado, ahora);
    }
  }

  private async hayOtroTurnoLibre(turno: TurnoConSusDatos, ahora: Date) {
    // Si falla el mapa, se conserva el aviso de fin sin ofrecer otro turno.
    const mapa = await this.mapa.ejecutar(fechaEnLima(ahora)).catch(() => undefined);
    return mapa !== undefined && turnoContiguo(mapa, turno.canchaId, turno.fin)?.estado === 'DISPONIBLE';
  }
}
