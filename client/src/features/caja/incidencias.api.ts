import { enviarJson } from "@/compartido/api/enviar-json";

export interface DevolucionFallida {
  id: number;
  reserva: string;
  cancha: string;
  inicio: string;
  titular: string;
  medio: string;
  motivo: string;
  monto: string;
  intentos: number;
  ultimoIntentoEn: string | null;
  mensaje: string | null;
}

export interface ComprobanteConProblema {
  id: number;
  tipo: string;
  numero: string;
  reserva: string;
  titular: string;
  total: string;
  estado: "RECHAZADO" | "POR_ENVIAR";
  codigoDeRespuesta: string | null;
  mensajeDeRespuesta: string | null;
  intentos: number;
  ultimoIntentoEn: string | null;
}

export interface IncidenciasDeCajaRespuesta {
  devolucionesFallidas: DevolucionFallida[];
  comprobantesRechazados: ComprobanteConProblema[];
  total: number;
}

export interface ResultadoDeReintentoDeDevolucion {
  id: number;
  estado: "DEVUELTA" | "PENDIENTE" | "FALLIDA";
  mensaje: string | null;
}

export interface ResultadoDeReintentoDeComprobante {
  id: number;
  estado: "ACEPTADO" | "RECHAZADO" | "POR_ENVIAR";
  codigo: string | null;
  mensaje: string;
}

const RUTA = "/api/administracion/caja/incidencias";

export function listarIncidenciasDeCaja(senal?: AbortSignal) {
  return enviarJson<IncidenciasDeCajaRespuesta>(RUTA, "GET", undefined, senal);
}

export function reintentarDevolucionEnLinea(id: number) {
  return enviarJson<ResultadoDeReintentoDeDevolucion>(`${RUTA}/devoluciones/${id}/reintento`, "POST");
}

export function reintentarComprobante(id: number) {
  return enviarJson<ResultadoDeReintentoDeComprobante>(`${RUTA}/comprobantes/${id}/reintento`, "POST");
}
