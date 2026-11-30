export const MINUTOS_DE_VIGENCIA_DEL_ENLACE = 30;

/** Lo que se responde a todo pedido, exista o no la cuenta, para no revelar qué correos están registrados. */
export const MENSAJE_DE_PEDIDO_RECIBIDO =
  'Si el correo está registrado, te enviamos un enlace para cambiar tu contraseña. Revisa también la carpeta de spam.';

export const MENSAJE_DE_ENLACE_INVALIDO =
  'Este enlace ya no sirve. Pide uno nuevo.';

/** Cuántos pedidos se aceptan por hora desde una misma IP y para un mismo correo. */
export const PEDIDOS_POR_HORA = 5;

/** Hasta cuándo sirve un enlace pedido en este momento. */
export function vencimientoDelEnlace(ahora: Date): Date {
  return new Date(ahora.getTime() + MINUTOS_DE_VIGENCIA_DEL_ENLACE * 60 * 1000);
}
