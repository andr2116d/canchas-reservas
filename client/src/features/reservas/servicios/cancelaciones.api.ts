import { enviarJson, type RespuestaDeLaApi } from "@/compartido/api/enviar-json";
import { consultarEnVivo } from "@/compartido/disponibilidad/consultar-en-vivo";
import type { ResultadoEnVivo } from "@/compartido/disponibilidad/use-consulta-en-vivo";
import type { EleccionDeDevolucion } from "@/compartido/reservas/eleccion-de-devolucion";
import type { DatosDeBusqueda } from "../esquemas/recepcion.schema";
import type { ClienteConReservas, CompensacionPendiente, MotivoDeCancelacion, PrevisionEnRecepcion, ReservaAfectada } from "./cancelaciones";
import type { MetodoDelLocal } from "./reservas";

const ruta = (codigo: string) => `/api/recepcion/reservas/${encodeURIComponent(codigo)}/cancelacion`;
const deLaCompensacion = (codigo: string, accion: string) => `/api/compensaciones/${encodeURIComponent(codigo)}/${accion}`;

export type ResultadoDePrevisionEnRecepcion = { tipo: "prevista"; prevision: PrevisionEnRecepcion } | { tipo: "error"; mensaje: string };

export interface PedidoDeRecepcion extends EleccionDeDevolucion {
  motivo: MotivoDeCancelacion;
  descripcion?: string;
  totalADevolver: string;
}

export type ResultadoDeCancelarEnRecepcion =
  | { tipo: "cancelada" }
  | { tipo: "cambio"; mensaje: string; prevision: PrevisionEnRecepcion }
  | { tipo: "rechazada"; mensaje: string; errores: Record<string, string> }
  | { tipo: "error"; mensaje: string };

/** Lo que pasaría al cancelar ahora con ese motivo, con la reserva para confirmarla. */
export async function preverEnRecepcion(codigo: string, motivo: MotivoDeCancelacion): Promise<ResultadoDePrevisionEnRecepcion> {
  const respuesta = await enviarJson<PrevisionEnRecepcion>(`${ruta(codigo)}?motivo=${motivo}`, "GET");
  return respuesta.tipo === "aceptado" ? { tipo: "prevista", prevision: respuesta.cuerpo } : { tipo: "error", mensaje: respuesta.mensaje };
}

/** Confirma con lo que se mostró; si el resultado cambió, trae el nuevo; si falta un dato, dice cuál. */
export async function cancelarEnRecepcion(codigo: string, pedido: PedidoDeRecepcion): Promise<ResultadoDeCancelarEnRecepcion> {
  const respuesta = await enviarJson(ruta(codigo), "POST", pedido);
  if (respuesta.tipo === "aceptado") return { tipo: "cancelada" };
  if (respuesta.tipo === "sin-conexion") return { tipo: "error", mensaje: respuesta.mensaje };
  const prevision = respuesta.datos?.prevision as PrevisionEnRecepcion | undefined;
  if (prevision) return { tipo: "cambio", mensaje: respuesta.mensaje, prevision };
  if (Object.keys(respuesta.errores).length > 0) return { tipo: "rechazada", mensaje: respuesta.mensaje, errores: respuesta.errores };
  return { tipo: "error", mensaje: respuesta.mensaje };
}

export const consultarPorDevolver = (senal?: AbortSignal): Promise<ResultadoEnVivo<{ porDevolver: CompensacionPendiente[] }>> =>
  consultarEnVivo("/api/compensaciones", senal);

export const consultarEmergencias = (senal?: AbortSignal): Promise<ResultadoEnVivo<{ afectadas: ReservaAfectada[] }>> =>
  consultarEnVivo("/api/compensaciones/emergencias", senal);

/** Una entrega de dinero: monto, método y, con Yape o Plin, número de operación. */
export function registrarDevolucion(
  codigo: string,
  entrega: { monto: string; metodo: MetodoDelLocal; numeroOperacion?: string },
  origen?: number | { recorteId?: number; ausenciaId?: number },
): Promise<RespuestaDeLaApi<unknown>> {
  const recorteId = typeof origen === "number" ? origen : origen?.recorteId;
  const ausenciaId = typeof origen === "number" ? undefined : origen?.ausenciaId;
  const destino = recorteId !== undefined
    ? `/api/compensaciones/recortes/${recorteId}/devoluciones`
    : ausenciaId !== undefined
      ? `/api/compensaciones/ausencias/${ausenciaId}/devoluciones`
      : deLaCompensacion(codigo, "devoluciones");
  return enviarJson(destino, "POST", entrega);
}

export function habilitarCredito(codigo: string): Promise<RespuestaDeLaApi<unknown>> {
  return enviarJson(deLaCompensacion(codigo, "credito"), "POST");
}

/** Los clientes que coinciden con el documento o el celular, con sus reservas por jugar. */
export function buscarReservasDelCliente({ por, tipoDocumento, numeroDocumento, celular }: DatosDeBusqueda): Promise<RespuestaDeLaApi<{ clientes: ClienteConReservas[] }>> {
  return enviarJson("/api/compensaciones/clientes", "POST", por === "documento" ? { tipoDocumento, numeroDocumento } : { celular });
}
