import type { TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import { RUTA_DE_RESERVAR } from "./rutas-del-sitio";

/** Lo que ya se eligió para reservar: el día, el tipo de cancha, la hora y la cancha. */
export interface EleccionParaReservar {
  fecha?: string;
  tipo?: TipoDeCancha;
  desde?: string;
  canchaId?: number;
}

/** La dirección de reservar con lo que ya se eligió, para seguir donde se quedó. */
export function direccionDeLaEleccion({ fecha, tipo, desde, canchaId }: EleccionParaReservar): string {
  const parametros = new URLSearchParams();
  if (fecha) parametros.set("fecha", fecha);
  if (tipo) parametros.set("tipo", tipo);
  if (desde) parametros.set("desde", desde);
  if (canchaId) parametros.set("cancha", String(canchaId));
  const texto = parametros.toString();
  return texto ? `${RUTA_DE_RESERVAR}?${texto}` : RUTA_DE_RESERVAR;
}
