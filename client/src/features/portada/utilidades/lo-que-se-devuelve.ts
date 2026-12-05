import type { TarifaDelClub } from "@/compartido/club/servicios/club";
import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";

/** Lo que vuelve de un adelanto con ese porcentaje, redondeado a céntimos. */
export function devolucionDelAdelanto(adelanto: string, porcentaje: number): string {
  return (Math.round(Number(adelanto) * porcentaje) / 100).toFixed(2);
}

/** El adelanto con que se ejemplifica la cancelación: el de noche del primer tipo, si hay adelanto guardado. */
export function adelantoDeEjemplo(tarifas: TarifaDelClub[]): { monto: string; turno: string } | undefined {
  const tarifa = tarifas.find((t) => t.adelantoNoche);
  if (!tarifa?.adelantoNoche) return undefined;
  return { monto: tarifa.adelantoNoche, turno: `${NOMBRE_DEL_TIPO[tarifa.tipo].toLowerCase()} de noche` };
}

/** Un turno que pasa la mitad de día y la mitad de noche: cada mitad vale la mitad de su tarifa. */
export function turnoMitadYMitad(tarifa: TarifaDelClub): string {
  return ((Math.round(Number(tarifa.precioDia) * 100) + Math.round(Number(tarifa.precioNoche) * 100)) / 200).toFixed(2);
}

