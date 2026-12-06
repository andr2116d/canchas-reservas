import type { MedioEnLinea } from "../../servicios/pago.api";

/** Cómo se nombra cada medio en una frase: «Con tarjeta», «Con Yape», «Con QR». */
export const NOMBRE_DEL_MEDIO: Record<MedioEnLinea, string> = { TARJETA: "tarjeta", YAPE: "Yape", BILLETERA: "QR" };
