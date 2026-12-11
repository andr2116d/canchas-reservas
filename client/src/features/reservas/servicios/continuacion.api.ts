import { enviarJson } from "@/compartido/api/enviar-json";
import type { cobroParaEnviar } from "../esquemas/recepcion.schema";

export interface TurnoDeContinuacion {
  cancha: string;
  canchaId: number;
  inicio: string;
  fin: string;
  desde: string;
  hasta: string;
  precio: string;
}

export interface CotizacionDeContinuacion extends TurnoDeContinuacion {
  titularTieneDocumento: boolean;
}

type Pedido = Pick<TurnoDeContinuacion, "canchaId" | "inicio" | "fin" | "precio"> & {
  cobro: NonNullable<ReturnType<typeof cobroParaEnviar>>;
};

const ruta = (codigo: string) => `/api/recepcion/reservas/${encodeURIComponent(codigo)}/continuacion`;

export const consultarContinuacion = (codigo: string, senal: AbortSignal) =>
  enviarJson<CotizacionDeContinuacion>(ruta(codigo), "GET", undefined, senal);

export const confirmarContinuacion = (codigo: string, pedido: Pedido) =>
  enviarJson<TurnoDeContinuacion>(ruta(codigo), "POST", pedido);
