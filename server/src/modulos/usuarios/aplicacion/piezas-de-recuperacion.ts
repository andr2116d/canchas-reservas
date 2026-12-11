import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import type { EnviarCorreoUseCase } from '../../correo/aplicacion/enviar-correo.use-case';
import type { RecuperacionRepository } from '../dominio/recuperacion.repository';
import type { GeneradorDeCodigoDeRecuperacion } from './generador-de-codigo-de-recuperacion.port';

export const PIEZAS_DE_RECUPERACION = Symbol('PIEZAS_DE_RECUPERACION');

/** Lo que comparten los dos pasos de la recuperación: pedir el enlace y cambiar con él. */
export interface PiezasDeRecuperacion {
  recuperacion: RecuperacionRepository;
  generador: GeneradorDeCodigoDeRecuperacion;
  correos: EnviarCorreoUseCase;
  reloj: Reloj;
  /** Correo externo opcional de respaldo para recuperación de administración. */
  correoDeRecuperacionAdmin?: string | null;
}
