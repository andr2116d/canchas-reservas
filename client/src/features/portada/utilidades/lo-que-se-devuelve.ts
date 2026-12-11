import type { TarifaDelClub } from "@/compartido/club/servicios/club";
import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import { aCentimosExactos, enTextoDeSoles, haciaAbajo } from "@/compartido/dinero/redondeo";

/** El adelanto con que se ejemplifica la cancelación: el de noche del primer tipo, si hay adelanto guardado. */
export function adelantoDeEjemplo(tarifas: TarifaDelClub[]): { monto: string; turno: string } | undefined {
  const tarifa = tarifas.find((t) => t.adelantoNoche);
  if (!tarifa?.adelantoNoche) return undefined;
  return { monto: tarifa.adelantoNoche, turno: `${NOMBRE_DEL_TIPO[tarifa.tipo].toLowerCase()} de noche` };
}

/** Un turno que pasa la mitad de día y la mitad de noche: cada mitad vale la mitad de su tarifa, a 10 céntimos hacia abajo. */
export function turnoMitadYMitad(tarifa: TarifaDelClub): string {
  const suma = aCentimosExactos(tarifa.precioDia) + aCentimosExactos(tarifa.precioNoche);
  return enTextoDeSoles(haciaAbajo(Math.floor(suma / 2)));
}

