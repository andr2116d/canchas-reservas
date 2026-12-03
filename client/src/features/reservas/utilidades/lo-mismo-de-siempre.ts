import { direccionDeLaEleccion } from "@/compartido/sitio/direccion-de-reservar";
import { diaEnLima, sumarDias } from "@/compartido/ui/fecha-en-lima";
import type { ReservaEnMiLista } from "../servicios/reservas";

const DIA_DE_LA_SEMANA = new Intl.DateTimeFormat("es-PE", { weekday: "long", timeZone: "UTC" });
const numeroDelDia = (fecha: string) => new Date(`${fecha}T12:00:00Z`).getUTCDay();

/** Lo que se propone repetir: la cancha y la hora del último partido, y dónde reservarlo. */
export interface PartidoParaRepetir {
  cancha: string;
  dia: string;
  desde: string;
  direccion: string;
}

/**
 * El último partido jugado, para volver a reservarlo el próximo mismo día de la semana (nunca hoy,
 * que puede haber pasado su hora). Solo cuenta uno finalizado. La cancha la sugiere reservar.
 */
export function loMismoDeSiempre(historial: ReservaEnMiLista[], ahora: string): PartidoParaRepetir | undefined {
  const ultimo = historial.find((reserva) => reserva.estado === "FINALIZADA");
  if (!ultimo) return undefined;
  const hoy = diaEnLima(ahora);
  const faltan = (numeroDelDia(ultimo.fecha) - numeroDelDia(hoy) + 7) % 7 || 7;
  const fecha = sumarDias(hoy, faltan);
  return {
    cancha: ultimo.cancha.nombre,
    dia: DIA_DE_LA_SEMANA.format(new Date(`${ultimo.fecha}T12:00:00Z`)),
    desde: ultimo.desde,
    direccion: direccionDeLaEleccion({ fecha, tipo: ultimo.cancha.tipo, desde: ultimo.desde }),
  };
}
