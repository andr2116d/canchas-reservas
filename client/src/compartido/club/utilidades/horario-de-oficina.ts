import type { DiaDeLaSemana, HorarioDeOficina } from "../servicios/club";
import { agruparHorario } from "./horario-agrupado";

const enMinuscula = (texto: string) => texto.charAt(0).toLowerCase() + texto.slice(1);

function unirConY(partes: string[]): string {
  if (partes.length < 2) return partes.join("");
  return `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}`;
}

/** El horario de oficina para leerlo: «Lunes a viernes, de 08:00 a 16:00». */
export function horarioDeOficinaEnPalabras({ dias, abre, cierra }: HorarioDeOficina): string {
  const comoDiasDelClub = dias.map((dia) => ({ dia: dia as DiaDeLaSemana, abre, cierra, inicioDeLaNoche: cierra }));
  const tramos = agruparHorario(comoDiasDelClub).filter((tramo) => tramo.horas !== "Cerrado");
  const nombres = tramos.map((tramo, i) => (i === 0 ? tramo.dias : enMinuscula(tramo.dias)));
  return `${unirConY(nombres)}, de ${abre} a ${cierra}`;
}
