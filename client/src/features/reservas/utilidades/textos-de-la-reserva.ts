import type { MetodoDePago, PlazoDeCancelacion } from "../servicios/reservas";

/** Cómo se pagó, para completar una frase: «Adelanto en efectivo», «Pagó con Yape». */
export const COMO_SE_PAGO: Record<MetodoDePago, string> = { EFECTIVO: "en efectivo", YAPE: "con Yape", PLIN: "con Plin", TARJETA: "con tarjeta", CREDITO: "con tu crédito", BILLETERA: "con QR" };

const MOMENTO = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Un instante en la hora del local, corto: «vie 27 nov, 19:00». */
export function momentoDelLocal(instante: string): string {
  return MOMENTO.format(new Date(instante)).replace(/\./g, "").replace(/^(\S+),/, "$1");
}

/** Hasta cuándo rige un plazo de cancelación y qué devuelve. */
export function textoDelPlazo({ hasta, porcentaje, ofreceCredito }: PlazoDeCancelacion): { cuando: string; que: string } {
  const cuando = `Hasta el ${momentoDelLocal(hasta)}`;
  if (porcentaje === 0) return { cuando, que: "El adelanto no se devuelve" };
  const credito = ofreceCredito ? ", o crédito si lo prefieres" : "";
  return { cuando, que: `Se devuelve el ${porcentaje} % del adelanto${credito}` };
}

const aCentimos = (monto: string) => Math.round(Number(monto) * 100);

/** Lo que queda por pagar en el local después del adelanto, en soles con dos decimales. */
export function saldoEnElLocal(precio: string, adelanto: string): string {
  return ((aCentimos(precio) - aCentimos(adelanto)) / 100).toFixed(2);
}

/** Segundos como «M:SS». */
export function tiempoRestante(segundos: number): string {
  const minutos = Math.floor(segundos / 60);
  return `${minutos}:${String(segundos % 60).padStart(2, "0")}`;
}

const enMinutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
const enHora = (minutos: number) => `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;

/** Desde y hasta qué hora se hace el check-in (en varios turnos la tolerancia cuenta sobre el inicio del último). */
export function ventanaDeCheckIn(
  desde: string,
  { minutosAntes, minutosDespues }: { minutosAntes: number; minutosDespues: number },
  inicioDelUltimo = desde,
) {
  const inicio = enMinutos(desde);
  const ultimo = Math.max(inicio, enMinutos(inicioDelUltimo));
  return { desde: enHora(Math.max(0, inicio - minutosAntes)), hasta: enHora(Math.min(24 * 60 - 1, ultimo + minutosDespues)) };
}
