import { PANELES } from "./destino-de-sesion";

/** El turno del mapa que alguien quiere reservar, guardado en la dirección para no perderlo. */
export interface TurnoElegido {
  canchaId: number;
  fecha: string;
  desde: string;
  /** Cuántos turnos seguidos se eligieron; se omite cuando es 1. */
  turnos?: number;
}

export const RUTA_DE_CONFIRMACION = "/inicio/reservar/confirmar";
export const RUTA_SIN_CUENTA = "/reservar/sin-cuenta";

// Los mismos topes que la API: ids `integer` de PostgreSQL, fechas AAAA-MM-DD, horas HH:MM y 1 a 24 turnos.
const MAXIMO_ID = 2_147_483_647;
const ES_ID = /^\d{1,10}$/;
const ES_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const ES_HORA = /^\d{2}:\d{2}$/;
const ES_TURNOS = /^([1-9]|1\d|2[0-4])$/;

/** Cantidad de turnos de la dirección si es un entero válido mayor a 1; si es 1 o inválido se omite. */
export function leerCantidadDeTurnos(valor: string | null): number | undefined {
  if (!valor || !ES_TURNOS.test(valor)) return undefined;
  const cantidad = Number(valor);
  return cantidad > 1 ? cantidad : undefined;
}

/** El turno de la dirección si tiene la forma correcta; si no, nada (se ignora). */
export function leerTurnoElegido(parametros: URLSearchParams): TurnoElegido | undefined {
  const [cancha, fecha, desde] = ["cancha", "fecha", "desde"].map((clave) => parametros.get(clave) ?? "");
  const canchaId = ES_ID.test(cancha) ? Number(cancha) : 0;
  if (canchaId < 1 || canchaId > MAXIMO_ID || !ES_FECHA.test(fecha) || !ES_HORA.test(desde)) return undefined;
  const turnos = leerCantidadDeTurnos(parametros.get("turnos"));
  return turnos ? { canchaId, fecha, desde, turnos } : { canchaId, fecha, desde };
}

/** La ruta con el turno en la dirección, o tal cual si no hay turno. */
export function conElTurno(ruta: string, turno?: TurnoElegido): string {
  if (!turno) return ruta;
  const parametros = new URLSearchParams({ cancha: String(turno.canchaId), fecha: turno.fecha, desde: turno.desde });
  if (turno.turnos && turno.turnos > 1) parametros.set("turnos", String(turno.turnos));
  return `${ruta}?${parametros.toString()}`;
}

/** Tras ingresar o crear la cuenta, el jugador que eligió un turno vuelve a confirmarlo. */
export function destinoConTurno(destino: string, turno?: TurnoElegido): string {
  return destino === PANELES.JUGADOR && turno ? conElTurno(RUTA_DE_CONFIRMACION, turno) : destino;
}

/** El turno de la dirección actual del navegador. */
export function turnoDeLaDireccion(): TurnoElegido | undefined {
  return typeof window === "undefined" ? undefined : leerTurnoElegido(new URLSearchParams(window.location.search));
}
