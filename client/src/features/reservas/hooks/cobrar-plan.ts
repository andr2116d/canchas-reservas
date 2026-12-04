import type { MedioEnLinea } from "../servicios/pago.api";
import type { ParteDelPlan } from "../utilidades/plan-de-pago";

/** En qué va cada parte del plan mientras se cobra. */
export type EstadoDeLaParte = "PAGANDO" | "PAGADA" | "RECHAZADA" | "ESPERANDO_QR";

/** Lo que pasó con una parte: aprobada (y si con ella se confirmó), rechazada, inválida o un QR por escanear. */
export type ResultadoDeLaParte =
  | { tipo: "aprobada"; confirmada: boolean }
  | { tipo: "rechazada"; mensaje: string }
  | { tipo: "invalida"; mensaje: string; errores: Record<string, string> }
  | { tipo: "esperaQr" };

/** Cómo terminó el plan: todo cobrado, un QR esperando o la parte que no se pudo cobrar. */
export type ResultadoDelPlan =
  | { tipo: "completo"; confirmada: boolean }
  | { tipo: "esperaQr" }
  | { tipo: "rechazada"; medio: MedioEnLinea; mensaje: string }
  | { tipo: "invalida"; medio: MedioEnLinea; mensaje: string; errores: Record<string, string> };

interface Cobro {
  cobrarParte: (parte: ParteDelPlan) => Promise<ResultadoDeLaParte>;
  alAvanzar: (medio: MedioEnLinea, estado: EstadoDeLaParte) => void;
}

const ESTADO_FINAL: Record<ResultadoDeLaParte["tipo"], EstadoDeLaParte> = {
  aprobada: "PAGADA",
  rechazada: "RECHAZADA",
  invalida: "RECHAZADA",
  esperaQr: "ESPERANDO_QR",
};

/**
 * Cobra las partes una tras otra con un solo botón. Se detiene en la primera que no se aprueba:
 * lo ya cobrado queda y se puede pagar lo que falta. El QR, al final, queda esperando que se escanee.
 */
export async function cobrarPlan(partes: ParteDelPlan[], { cobrarParte, alAvanzar }: Cobro): Promise<ResultadoDelPlan> {
  let confirmada = false;
  for (const parte of partes) {
    alAvanzar(parte.medio, "PAGANDO");
    const resultado = await cobrarParte(parte);
    alAvanzar(parte.medio, ESTADO_FINAL[resultado.tipo]);
    if (resultado.tipo === "esperaQr") return resultado;
    if (resultado.tipo !== "aprobada") return { ...resultado, medio: parte.medio };
    confirmada = resultado.confirmada;
    if (confirmada) break;
  }
  return { tipo: "completo", confirmada };
}
