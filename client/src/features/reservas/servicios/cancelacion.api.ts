import { enviarJson } from "@/compartido/api/enviar-json";
import type { EleccionDeDevolucion } from "@/compartido/reservas/eleccion-de-devolucion";
import type { PrevisionDeCancelacion } from "./reservas";

export type ResultadoDePrevision = { tipo: "prevista"; prevision: PrevisionDeCancelacion } | { tipo: "error"; mensaje: string };

export type ResultadoDeCancelar =
  | { tipo: "cancelada" }
  | { tipo: "cambio"; mensaje: string; prevision: PrevisionDeCancelacion }
  | { tipo: "error"; mensaje: string };

const ruta = (codigo: string) => `/api/reservas/${encodeURIComponent(codigo)}/cancelacion`;

/** Lo que pasaría al cancelar ahora; si ya no se puede, por qué. */
export async function preverCancelacion(codigo: string): Promise<ResultadoDePrevision> {
  const respuesta = await enviarJson<PrevisionDeCancelacion>(ruta(codigo), "GET");
  if (respuesta.tipo === "aceptado") return { tipo: "prevista", prevision: respuesta.cuerpo };
  return { tipo: "error", mensaje: respuesta.mensaje };
}

/** Confirma con lo que se mostró; si el resultado cambió, trae el nuevo para volver a mostrarlo. */
export async function cancelarReserva(codigo: string, pedido: EleccionDeDevolucion & { totalADevolver: string }): Promise<ResultadoDeCancelar> {
  const respuesta = await enviarJson(ruta(codigo), "POST", pedido);
  if (respuesta.tipo === "aceptado") return { tipo: "cancelada" };
  if (respuesta.tipo === "sin-conexion") return { tipo: "error", mensaje: respuesta.mensaje };
  const prevision = respuesta.datos?.prevision as PrevisionDeCancelacion | undefined;
  if (prevision) return { tipo: "cambio", mensaje: respuesta.mensaje, prevision };
  return { tipo: "error", mensaje: Object.values(respuesta.errores)[0] ?? respuesta.mensaje };
}
