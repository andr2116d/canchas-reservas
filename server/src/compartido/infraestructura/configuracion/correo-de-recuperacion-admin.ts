import { Correo } from '../../dominio/correo.value-object';
import type { Entorno } from './configuracion';

export const CORREO_DE_RECUPERACION_ADMIN = Symbol(
  'CORREO_DE_RECUPERACION_ADMIN',
);

/**
 * Correo externo opcional al que llegan los enlaces y avisos de recuperación de
 * administración (el dominio corporativo no tiene buzón). Si queda vacío, se usa
 * el comando del servidor para restablecer la cuenta.
 */
export function leerCorreoDeRecuperacionAdmin(
  entorno: Entorno,
  dominioCorporativo: string,
): string | null {
  const valor = entorno.CORREO_DE_RECUPERACION_ADMIN?.trim();
  if (!valor) return null;
  let correo: Correo;
  try {
    correo = Correo.crear(valor);
  } catch {
    throw new Error('CORREO_DE_RECUPERACION_ADMIN debe ser un correo válido.');
  }
  const dominio = dominioCorporativo.trim().toLowerCase();
  if (correo.direccion.endsWith(`@${dominio}`)) {
    throw new Error(
      `CORREO_DE_RECUPERACION_ADMIN no puede usar el dominio corporativo ${dominio}.`,
    );
  }
  return correo.direccion;
}
