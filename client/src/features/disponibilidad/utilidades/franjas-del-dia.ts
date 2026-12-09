import { enSoles } from "@/compartido/ui/textos-del-local";
import type { HoraDelTipo } from "./turnos-por-hora";

export type Franja = "DIA" | "NOCHE";

/** Un turno que empieza de día y termina de noche se busca de día: es cuando empieza. */
export const franjaDe = (hora: HoraDelTipo): Franja => (hora.franja === "NOCHE" ? "NOCHE" : "DIA");

/** El turno completo más barato: el corto del final cuesta menos y haría creer que la franja es más barata. */
export function precioMasBajo(horas: HoraDelTipo[]): string {
  const completas = horas.filter((h) => !h.corto);
  return (completas.length > 0 ? completas : horas).map((h) => h.precio).sort((a, b) => Number(a) - Number(b))[0];
}

/** El precio de cada franja una sola vez, desde su turno más barato: «De día S/ 60.00 · de noche S/ 80.00, desde las 18:00». */
export function textoDeLasFranjas(horas: HoraDelTipo[], inicioDeLaNoche: string): string {
  const dia = horas.filter((h) => franjaDe(h) === "DIA");
  const noche = horas.filter((h) => franjaDe(h) === "NOCHE");
  const deDia = dia.length > 0 ? `De día ${enSoles(precioMasBajo(dia))}` : "";
  const deNoche = noche.length > 0 ? `${deDia ? "de noche" : "De noche"} ${enSoles(precioMasBajo(noche))}, desde las ${inicioDeLaNoche}` : "";
  return [deDia, deNoche].filter(Boolean).join(" · ");
}
