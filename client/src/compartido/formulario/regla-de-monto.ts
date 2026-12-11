import type { Regla } from "./reglas-de-datos-personales";

// Las mismas reglas que aplica el server: soles con hasta dos decimales, punto o coma.
const MONTO = /^(\d+)(?:[.,](\d+))?$/;
const MAXIMO_EN_CENTIMOS = 9_999_999;
// La moneda más chica en circulación es la de 10 céntimos.
const MONEDA_MAS_CHICA = 10;

/** Los céntimos de un monto bien escrito, o el error que el server daría. */
function leerCentimos(valor: string): number | string {
  const limpio = valor.trim();
  if (limpio === "") return "Ingresa el monto.";
  const partes = MONTO.exec(limpio);
  if (!partes) return "Ingresa el monto en soles, por ejemplo 50 o 49.90.";
  const [, soles, decimales = ""] = partes;
  if (decimales.length > 2) return "Usa como máximo dos decimales.";
  const centimos = Number(soles) * 100 + Number(decimales.padEnd(2, "0"));
  if (centimos === 0) return "El monto debe ser mayor que cero.";
  if (centimos > MAXIMO_EN_CENTIMOS) return "El monto no puede pasar de S/ 99999.99.";
  return centimos;
}

/** Monto en soles mayor que cero, con hasta dos decimales. */
export const reglaDeMonto: Regla = (valor) => {
  const leido = leerCentimos(valor);
  return typeof leido === "string" ? leido : undefined;
};

/** Un precio que también se cobra en efectivo: en múltiplos de 10 céntimos. */
export const reglaDeMontoCobrable: Regla = (valor) => {
  const leido = leerCentimos(valor);
  if (typeof leido === "string") return leido;
  const resto = leido % MONEDA_MAS_CHICA;
  if (resto === 0) return undefined;
  const ejemplo = ((leido - resto) / 100).toFixed(2);
  return `Usa múltiplos de 10 céntimos, por ejemplo ${ejemplo}: se tiene que poder cobrar en efectivo.`;
};
