import { reglaDeMonto } from "@/compartido/formulario/regla-de-monto";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { MedioEnLinea } from "../servicios/pago.api";

/** Un monto en soles («49.90» o «49,90») en céntimos. */
export const aCentimos = (monto: string) => Math.round(Number(monto.trim().replace(",", ".")) * 100);

/** Las mismas reglas del server para una parte: un monto válido, sin pasar lo que falta ni el máximo de Yape. */
export function validarParte({ monto, medio, falta, maximoConYape }: { monto: string; medio: MedioEnLinea; falta: string; maximoConYape: string }): string | undefined {
  const formato = reglaDeMonto(monto);
  if (formato) return formato;
  if (aCentimos(monto) > aCentimos(falta)) return `El monto no puede pasar de ${enSoles(falta)}, lo que falta pagar.`;
  if (medio === "YAPE" && aCentimos(monto) > aCentimos(maximoConYape)) return `Con Yape se paga como máximo ${enSoles(maximoConYape)} por vez.`;
}

/** Con todos los pagos permitidos menos uno ya hechos, el siguiente debe completar lo que falta. */
export const esLaUltimaParte = ({ cobrosAprobados, maximoDeCobros }: { cobrosAprobados: number; maximoDeCobros: number }) => cobrosAprobados >= maximoDeCobros - 1;

/** Lo que devuelve un plazo de la regla de cancelación: su porcentaje del adelanto, en soles. */
export const devolucionDelPlazo = (adelanto: string, porcentaje: number) => (Math.round((aCentimos(adelanto) * porcentaje) / 100) / 100).toFixed(2);

/** Si lo pagado ya cubre el adelanto: al vencer el plazo, la reserva queda confirmada. */
export const cubreElAdelanto = ({ pagado, adelanto }: { pagado: string; adelanto: string }) => aCentimos(pagado) >= aCentimos(adelanto);
