import { reglaDeCorreo } from "@/compartido/formulario/reglas-de-datos-personales";

// La pasarela (Culqi) acepta correos de hasta 50 caracteres; el registro permite hasta 254.
export const LARGO_MAXIMO_DEL_CORREO_DEL_PAGO = 50;

/** Si el correo de la cuenta es más largo de lo que acepta la pasarela y hace falta otro. */
export const pideOtroCorreo = (deLaCuenta: string) => deLaCuenta.length > LARGO_MAXIMO_DEL_CORREO_DEL_PAGO;

/** El error del correo indicado solo para el pago, con las reglas del server. */
export function errorDelCorreoDelPago(valor: string): string | undefined {
  if (!valor.trim()) return "Ingresa un correo para este pago.";
  const formato = reglaDeCorreo(valor);
  if (formato) return formato;
  if (valor.trim().length > LARGO_MAXIMO_DEL_CORREO_DEL_PAGO)
    return `Ingresa un correo de hasta ${LARGO_MAXIMO_DEL_CORREO_DEL_PAGO} caracteres: la pasarela no acepta uno más largo.`;
}
