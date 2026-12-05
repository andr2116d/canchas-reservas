import type { DiaDeLaSemana, DiaDelClub } from "../servicios/club";

// Como `Date.getUTCDay()`: el domingo es 0.
const POR_NUMERO: DiaDeLaSemana[] = ["DOMINGO", "LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES", "SABADO"];

/** A qué hora abre y cierra el local en una fecha `AAAA-MM-DD` del calendario de Lima. */
export function horarioDeHoy(dias: DiaDelClub[], fecha: string): string {
  const dia = POR_NUMERO[new Date(`${fecha}T12:00:00Z`).getUTCDay()];
  const delDia = dias.find((d) => d.dia === dia);
  return delDia ? `Hoy de ${delDia.abre} a ${delDia.cierra}` : "Hoy no abrimos";
}
