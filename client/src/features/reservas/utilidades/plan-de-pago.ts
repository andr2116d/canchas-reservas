import { reglaDeMonto } from "@/compartido/formulario/regla-de-monto";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { MedioEnLinea } from "../servicios/pago.api";
import { aCentimos } from "./parte-del-pago";

/**
 * El orden en que se cobra: Yape primero, porque su código de aprobación vence en 2 minutos; la
 * tarjeta, que puede pedir la verificación del banco; y el QR al final, porque no se devuelve al QR.
 */
export const ORDEN_DE_LOS_MEDIOS: readonly MedioEnLinea[] = ["YAPE", "TARJETA", "BILLETERA"];
export const MEDIOS_SIN_QR: readonly MedioEnLinea[] = ["YAPE", "TARJETA"];
export const mediosEnLinea = (conQr: boolean): readonly MedioEnLinea[] => (conQr ? ORDEN_DE_LOS_MEDIOS : MEDIOS_SIN_QR);

export interface ParteDelPlan {
  medio: MedioEnLinea;
  monto: string;
}

export interface LimitesDelPlan {
  maximoConYape: string;
  conQr: { minimo: string; maximo: string } | null;
  /** Los pagos que quedan de los permitidos. */
  restantes: number;
}

const enTexto = (centimos: number) => (centimos / 100).toFixed(2);

/** Las partes en el orden en que se cobran; la última completa lo que falta. */
export function partesDelPlan(
  medios: readonly MedioEnLinea[],
  montos: Partial<Record<MedioEnLinea, string>>,
  falta: string,
  conQr = true,
): ParteDelPlan[] {
  const ordenados = mediosEnLinea(conQr).filter((medio) => medios.includes(medio));
  if (ordenados.length === 2 && ordenados[1] === "TARJETA" && montos.TARJETA !== undefined) {
    const tarjeta = montos.TARJETA;
    const cubierto = reglaDeMonto(tarjeta) ? 0 : aCentimos(tarjeta);
    return [
      { medio: "YAPE", monto: enTexto(Math.max(0, aCentimos(falta) - cubierto)) },
      { medio: "TARJETA", monto: tarjeta },
    ];
  }
  const previas = ordenados.slice(0, -1).map((medio) => ({ medio, monto: montos[medio] ?? "" }));
  const ultimo = ordenados.at(-1);
  if (!ultimo) return [];
  const cubierto = previas.reduce((suma, { monto }) => suma + (reglaDeMonto(monto) ? 0 : aCentimos(monto)), 0);
  return [...previas, { medio: ultimo, monto: enTexto(Math.max(0, aCentimos(falta) - cubierto)) }];
}

function errorDeLaParte({ medio, monto }: ParteDelPlan, esLaUltima: boolean, limites: LimitesDelPlan): string | undefined {
  if (medio === "BILLETERA" && !limites.conQr) return "El pago con QR no está disponible por ahora. Paga con tarjeta o Yape.";
  if (esLaUltima && monto === "0.00") return "Los otros medios ya cubren todo: quita este medio o baja sus montos.";
  const formato = reglaDeMonto(monto);
  if (formato) return formato;
  if (medio === "YAPE" && aCentimos(monto) > aCentimos(limites.maximoConYape)) return `Con Yape se paga como máximo ${enSoles(limites.maximoConYape)} por vez.`;
  if (medio === "BILLETERA" && limites.conQr) {
    const { minimo, maximo } = limites.conQr;
    if (aCentimos(monto) < aCentimos(minimo) || aCentimos(monto) > aCentimos(maximo))
      return `Con QR se paga desde ${enSoles(minimo)} hasta ${enSoles(maximo)}. Ajusta el reparto o quita el QR.`;
  }
}

/** Los errores del plan con las mismas reglas del server, por medio; `medios` si la elección no sirve. */
export function erroresDelPlan(partes: ParteDelPlan[], limites: LimitesDelPlan): Partial<Record<MedioEnLinea | "medios", string>> {
  if (limites.restantes <= 0) return { medios: "Ya se hicieron los pagos permitidos para esta reserva." };
  if (partes.length === 0) return { medios: "Elige cómo pagas." };
  if (partes.length > limites.restantes)
    return { medios: limites.restantes === 1 ? "Te queda 1 pago: elige un solo medio." : `Te quedan ${limites.restantes} pagos: elige hasta ${limites.restantes} medios.` };
  const errores: Partial<Record<MedioEnLinea, string>> = {};
  partes.forEach((parte, indice) => {
    const error = errorDeLaParte(parte, indice === partes.length - 1, limites);
    if (error) errores[parte.medio] = error;
  });
  return errores;
}
