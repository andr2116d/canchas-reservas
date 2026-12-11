import { enviarJson } from "@/compartido/api/enviar-json";
import type { METODOS_DE_COBRO } from "../esquemas/recepcion.schema";
import type { ComprobanteDelPedido } from "../utilidades/comprobante-del-plan";

export type DecisionDelCargo = "ACEPTADO" | "RECHAZADO";

export interface CargoDeMaterial {
  total: string;
  estadoDelCargo: "SIN_CARGO" | "PENDIENTE" | "COBRADO";
  decisionDelCargo: DecisionDelCargo | null;
}

export interface EntregaDeMaterial {
  adicionalId: number;
  nombre: string;
  precioUnitario: string;
  cantidadEntregada: number;
}

export interface DetalleDeMaterial {
  codigo: string;
  puedeEditar: boolean;
  titularTieneDocumento?: boolean;
  cargo: CargoDeMaterial | null;
  pedidos: number[];
  entregas: EntregaDeMaterial[];
  catalogoActivo: { id: number; nombre: string; precioUnitario: string }[];
}

const ruta = (codigo: string) => `/api/recepcion/reservas/${encodeURIComponent(codigo)}/material`;

export const consultarMaterial = (codigo: string, senal?: AbortSignal) =>
  enviarJson<DetalleDeMaterial>(ruta(codigo), "GET", undefined, senal);
export const registrarEntrega = (codigo: string, adicionalId: number, cantidadEntregada: number) =>
  enviarJson<EntregaDeMaterial[]>(`${ruta(codigo)}/entregas`, "POST", { adicionalId, cantidadEntregada });
export const quitarEntrega = (codigo: string, adicionalId: number) =>
  enviarJson<EntregaDeMaterial[]>(`${ruta(codigo)}/entregas/${adicionalId}`, "DELETE");
export const registrarDevolucion = (codigo: string, materiales: { adicionalId: number; devueltasEnBuenEstado: number; nota?: string }[], decisionDelCargo?: DecisionDelCargo) =>
  enviarJson<CargoDeMaterial>(`${ruta(codigo)}/devolucion`, "POST", { materiales, decisionDelCargo });
export const cobrarMaterial = (
  codigo: string,
  datos: {
    monto: string;
    metodo: keyof typeof METODOS_DE_COBRO;
    numeroOperacion?: string;
    evidenciaId?: number;
  } & ComprobanteDelPedido,
) => enviarJson<CargoDeMaterial>(`${ruta(codigo)}/cobro`, "POST", datos);
