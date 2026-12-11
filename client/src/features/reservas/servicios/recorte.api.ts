import { enviarJson } from "@/compartido/api/enviar-json";
import type { FormaDeDevolucion, FormaDeRecibir, LineaASuMedio } from "@/compartido/reservas/cancelacion";
import type { ComprobanteDelPedido } from "../utilidades/comprobante-del-plan";
import type { MetodoDelLocal } from "./reservas";

export interface TurnoDePrevisionDeRecorte {
  inicio: string;
  fin: string;
  precio: string;
  adelanto: string;
  sinEmpezar: boolean;
}

export interface TurnoQuitadoPrevisto {
  inicio: string;
  fin: string;
  precio: string;
  adelanto: string;
  minutosDeAnticipacion: number;
  desdeHoras: number;
  porcentaje: number;
  anticipo: string;
  devolucion: string;
  retenido: string;
}

export interface PrevisionDeRecorte {
  cantidad: number;
  maximoQuitable: number;
  precioAnterior: string;
  precioNuevo: string;
  adelantoAnterior: string;
  adelantoNuevo: string;
  pagadoAntes: string;
  retenido: string;
  aDevolver: string;
  aCobrarAhora: string;
  saldoRestante: string;
  formas: FormaDeRecibir[];
  aSusMedios: LineaASuMedio[] | null;
  turnosRestantes: TurnoDePrevisionDeRecorte[];
  turnosQuitados: TurnoQuitadoPrevisto[];
  reserva: {
    codigo: string;
    estado: "CONFIRMADA" | "EN_JUEGO";
    titular: { id: number; identidadValidada: boolean; tieneDocumento?: boolean };
    cliente: string;
    cancha: string;
    fecha: string;
    desde: string;
    hasta: string;
  };
}

export interface PedidoDeRecorte {
  cantidad: number;
  totalADevolver: string;
  retenido: string;
  forma?: FormaDeRecibir;
  restoEn?: FormaDeDevolucion;
  cobro?: { monto: string; metodo: MetodoDelLocal; numeroOperacion?: string; evidenciaId?: number } & ComprobanteDelPedido;
  entregaEnElActo?: { metodo: MetodoDelLocal; numeroOperacion?: string };
}

export interface ResultadoDelRecorte {
  recorteId: number;
  codigo: string;
  finNuevo: string;
  precioNuevo: string;
  retenido: string;
  devolucionEnDinero: string;
  devolucionEnCredito: string;
  devolucionPorLaPasarela: string;
  /** Lo pagado con crédito, que vuelve solo al crédito del cliente. */
  devolucionAlCredito: string;
  entregadoEnElActo: boolean;
  cobradoEnElActo: string;
}

export type RespuestaDePrevisionDeRecorte =
  | { tipo: "prevista"; prevision: PrevisionDeRecorte }
  | { tipo: "error"; mensaje: string };

export type RespuestaDeRecorte =
  | { tipo: "recortada"; resultado: ResultadoDelRecorte }
  | { tipo: "cambio"; mensaje: string; prevision: PrevisionDeRecorte }
  | { tipo: "error"; mensaje: string; errores?: Record<string, string> };

const ruta = (codigo: string) => `/api/recepcion/reservas/${encodeURIComponent(codigo)}/quitar-turnos`;

export async function preverRecorte(codigo: string, cantidad = 1, senal?: AbortSignal): Promise<RespuestaDePrevisionDeRecorte> {
  const respuesta = await enviarJson<PrevisionDeRecorte>(`${ruta(codigo)}?cantidad=${cantidad}`, "GET", undefined, senal);
  return respuesta.tipo === "aceptado" ? { tipo: "prevista", prevision: respuesta.cuerpo } : { tipo: "error", mensaje: respuesta.mensaje };
}

export async function confirmarRecorte(codigo: string, pedido: PedidoDeRecorte): Promise<RespuestaDeRecorte> {
  const respuesta = await enviarJson<ResultadoDelRecorte>(ruta(codigo), "POST", pedido);
  if (respuesta.tipo === "aceptado") return { tipo: "recortada", resultado: respuesta.cuerpo };
  if (respuesta.tipo === "sin-conexion") return { tipo: "error", mensaje: respuesta.mensaje };
  if (respuesta.estado === 409 && respuesta.datos?.prevision) {
    const actual = await preverRecorte(codigo, pedido.cantidad);
    if (actual.tipo === "prevista") return { tipo: "cambio", mensaje: respuesta.mensaje, prevision: actual.prevision };
    return actual;
  }
  return { tipo: "error", mensaje: respuesta.mensaje, errores: respuesta.errores };
}
