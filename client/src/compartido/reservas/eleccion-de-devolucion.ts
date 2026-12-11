import type { FormaDeDevolucion, FormaDeRecibir, PrevisionDeCancelacion } from "./cancelacion";

/** Lo que eligió quien cancela: la forma y, a los medios, cómo recibir lo que no vuelve solo. */
export interface EleccionDeDevolucion {
  forma?: FormaDeRecibir;
  restoEn?: FormaDeDevolucion;
}

export const ELEGIR_FORMA = "Elige cómo recibir la devolución.";

export type OpcionesDeMedios = Pick<PrevisionDeCancelacion, "formas" | "aSusMedios">;

/**
 * Lo que no vuelve solo (QR, pagos en el local, crédito usado) nunca es de una tarjeta: va a
 * recepción o, si la regla lo da, como crédito, aunque «todo en recepción» no se ofrezca.
 */
export const formasDelResto = (prevision: OpcionesDeMedios): FormaDeDevolucion[] =>
  prevision.formas.includes("CREDITO") ? ["DINERO", "CREDITO"] : ["DINERO"];

/** Si a los medios queda algo que no vuelve solo (QR, pagos en el local, crédito usado). */
export const quedaUnResto = (prevision: OpcionesDeMedios) => (prevision.aSusMedios ?? []).some(({ vuelveSolo }) => !vuelveSolo);

/** Devolver a los medios va marcado si se ofrece; si hay una sola forma, esa. */
export function formaPorDefecto(prevision: PrevisionDeCancelacion): FormaDeRecibir | undefined {
  if (prevision.formas.includes("A_SUS_MEDIOS")) return "A_SUS_MEDIOS";
  return prevision.formas.length === 1 ? prevision.formas[0] : undefined;
}

/** Qué se nombra al pedir que se elija: lo pagado con QR si lo hay; si no, lo demás. */
function loQueNoVuelve(prevision: PrevisionDeCancelacion): string {
  const medios = new Set((prevision.aSusMedios ?? []).filter(({ vuelveSolo }) => !vuelveSolo).map(({ medio }) => medio));
  return medios.has("BILLETERA") ? "lo pagado con QR" : "lo que no vuelve a su medio";
}

/** El pedido que se envía al server, o el error que impide enviarlo. */
export function leerEleccion(
  prevision: PrevisionDeCancelacion,
  eleccion: EleccionDeDevolucion,
): { pedido: EleccionDeDevolucion } | { error: string } {
  if (prevision.formas.length === 0) return { pedido: {} };
  const forma = eleccion.forma ?? (prevision.formas.length === 1 ? prevision.formas[0] : undefined);
  if (!forma || !prevision.formas.includes(forma)) return { error: ELEGIR_FORMA };
  if (forma !== "A_SUS_MEDIOS" || !quedaUnResto(prevision)) return { pedido: { forma } };
  const delResto = formasDelResto(prevision);
  const restoEn = eleccion.restoEn ?? (delResto.length === 1 ? delResto[0] : undefined);
  if (!restoEn || !delResto.includes(restoEn))
    return { error: `Elige si ${loQueNoVuelve(prevision)} va como crédito o en recepción.` };
  return { pedido: { forma, restoEn } };
}
