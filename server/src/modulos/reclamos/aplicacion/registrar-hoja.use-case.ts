import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import type { AvisarUseCase } from '../../avisos/aplicacion/avisar.use-case';
import type { Correo } from '../../correo/dominio/correo';
import {
  type DatosDeLaHoja,
  HojaDeReclamacion,
} from '../dominio/hoja-de-reclamacion.entity';
import type { HojaRepository } from '../dominio/hoja.repository';
import {
  COPIAS_POR_CORREO,
  HOJAS_DE_UN_PICO,
  ventanasDelLibro,
} from '../dominio/limites-del-libro';
import { formatearCodigo } from '../dominio/codigo-de-seguimiento';
import { redactarCopiaDeLaHoja } from './copia-de-la-hoja';
import type { DatosDelProveedor, Proveedor } from './datos-del-proveedor.port';
import type { GeneradorDeCodigo } from './generador-de-codigo.port';
import type { VerificadorDePersonas } from './verificador-de-personas.port';
import { verHoja, type VistaDeLaHoja } from './vista-de-la-hoja';

/** Lo que el caso de uso necesita de otros módulos y de la infraestructura. */
export interface DependenciasDelRegistro {
  hojas: HojaRepository;
  verificador: VerificadorDePersonas;
  generador: GeneradorDeCodigo;
  proveedor: DatosDelProveedor;
  correos: { ejecutar(correo: Correo): Promise<void> };
  avisos: Pick<AvisarUseCase, 'alRol'>;
  reloj: Reloj;
}

/** La constancia que ve y recibe quien reclama al registrar su hoja. */
export interface Constancia {
  numero: string;
  codigo: string;
  registradaEn: Date;
  fechaLimite: string;
  proveedor: Proveedor;
  hoja: VistaDeLaHoja;
  /** Correos que ya recibieron el tope de copias en 24 horas: esta copia no se les envió. */
  correosSinCopia: string[];
}

/**
 * Registra una hoja sin pedir cuenta ni pago (DS 011-2011-PCM, art. 6): le da número y código de
 * seguimiento y envía la copia al correo de quien reclama y, si es menor de edad, de quien lo
 * representa, salvo a un correo que ya recibió el tope de copias del día.
 */
export class RegistrarHojaUseCase {
  constructor(private readonly d: DependenciasDelRegistro) {}

  /** Sin sesión de jugador (`titularId` nulo) exige la solución del desafío anti-bots. */
  async ejecutar(
    datos: DatosDeLaHoja,
    titularId: number | null,
    solucion: string | undefined,
  ): Promise<Constancia> {
    const hoja = HojaDeReclamacion.registrar(datos, this.d.reloj.ahora());
    if (titularId === null) await this.exigirElDesafio(solucion);
    const codigo = this.d.generador.generar();
    const { version, ...proveedor } = await this.d.proveedor.vigente();
    const { numero, anterioresPorCorreo, recientes } =
      await this.d.hojas.registrar(hoja, {
        codigo,
        titularId,
        datosDelLocalId: version,
        ...ventanasDelLibro(hoja.registradaEn),
      });
    const correosSinCopia = hoja.correos.filter(
      (correo) => (anterioresPorCorreo.get(correo) ?? 0) >= COPIAS_POR_CORREO,
    );
    const constancia: Constancia = {
      numero: numero.texto,
      codigo: formatearCodigo(codigo),
      registradaEn: hoja.registradaEn,
      fechaLimite: hoja.fechaLimite,
      proveedor,
      hoja: verHoja(hoja),
      correosSinCopia,
    };
    await this.enviarCopias(constancia, hoja.correos);
    await this.avisar(constancia.numero, recientes);
    return constancia;
  }

  /** Un desafío anti-bots nuevo para registrar una hoja sin sesión. */
  desafio(): Promise<Record<string, unknown>> {
    return this.d.verificador.desafio();
  }

  private async exigirElDesafio(solucion: string | undefined): Promise<void> {
    if (solucion && (await this.d.verificador.verificar(solucion))) return;
    throw new ReglaInvalidaError({
      desafio:
        'Espera a que termine la verificación y vuelve a enviar la hoja.',
    });
  }

  private async enviarCopias(
    constancia: Constancia,
    correos: string[],
  ): Promise<void> {
    const copia = redactarCopiaDeLaHoja(constancia);
    for (const para of correos) {
      if (!constancia.correosSinCopia.includes(para))
        await this.d.correos.ejecutar({ para, ...copia });
    }
  }

  /** Avisa de cada hoja nueva y, una sola vez por pico, de muchas hojas en una hora. */
  private async avisar(numero: string, recientes: number): Promise<void> {
    await this.d.avisos.alRol('ADMINISTRADOR', 'NUEVO_RECLAMO', numero);
    if (recientes === HOJAS_DE_UN_PICO)
      await this.d.avisos.alRol('ADMINISTRADOR', 'PICO_DE_HOJAS', numero);
  }
}
