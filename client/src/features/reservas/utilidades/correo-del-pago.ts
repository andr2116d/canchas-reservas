import { reglaDeCorreo } from "@/compartido/formulario/reglas-de-datos-personales";

/** Si el correo de la cuenta pasa del tope de la pasarela (si tiene) y hace falta otro. */
export const pideOtroCorreo = (deLaCuenta: string, maximo: number | null) => maximo !== null && deLaCuenta.length > maximo;

/** El error del correo indicado solo para el pago, con las reglas del server. */
export function errorDelCorreoDelPago(valor: string, maximo: number | null): string | undefined {
  if (!valor.trim()) return "Ingresa un correo para este pago.";
  const formato = reglaDeCorreo(valor);
  if (formato) return formato;
  if (maximo !== null && valor.trim().length > maximo) return `Ingresa un correo de hasta ${maximo} caracteres: la pasarela no acepta uno más largo.`;
}
