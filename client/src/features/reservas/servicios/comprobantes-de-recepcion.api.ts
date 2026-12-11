import { enviarJson } from "@/compartido/api/enviar-json";
import type { ComprobanteDeLaReserva } from "./comprobantes.api";

const rutaBase = (codigo: string) =>
  `/api/recepcion/reservas/${encodeURIComponent(codigo)}/comprobantes`;

export function listarComprobantesDeRecepcion(
  codigo: string,
  senal?: AbortSignal,
) {
  return enviarJson<ComprobanteDeLaReserva[]>(
    rutaBase(codigo),
    "GET",
    undefined,
    senal,
  );
}

export function rutaDePdfDeRecepcion(
  codigo: string,
  id: number,
  imprimir = false,
): string {
  return `${rutaBase(codigo)}/${id}/pdf${imprimir ? "?imprimir=1" : ""}`;
}

export function rutaDeXmlDeRecepcion(codigo: string, id: number): string {
  return `${rutaBase(codigo)}/${id}/xml`;
}
