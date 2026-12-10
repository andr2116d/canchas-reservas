import type { HoraDelTipo } from "./turnos-por-hora";

export type Franja = "DIA" | "NOCHE";

/** Un turno que empieza de día y termina de noche se busca de día: es cuando empieza. */
export const franjaDe = (hora: HoraDelTipo): Franja => (hora.franja === "NOCHE" ? "NOCHE" : "DIA");

/** El turno completo más barato: el corto del final cuesta menos y haría creer que la franja es más barata. */
export function precioMasBajo(horas: HoraDelTipo[]): string {
  const completas = horas.filter((h) => !h.corto);
  return (completas.length > 0 ? completas : horas).map((h) => h.precio).sort((a, b) => Number(a) - Number(b))[0];
}
