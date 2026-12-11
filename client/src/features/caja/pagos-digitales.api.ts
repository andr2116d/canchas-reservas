import { enviarJson } from "@/compartido/api/enviar-json";

export type EstadoDeRevision = "PENDIENTE" | "VERIFICADO" | "OBSERVADO";
export type DecisionDeRevision = Exclude<EstadoDeRevision, "PENDIENTE">;

export interface PagoConBilletera {
  id: number;
  codigoReserva: string;
  cancha: string;
  cliente: string;
  metodo: "YAPE" | "PLIN";
  monto: string;
  numeroOperacion: string | null;
  tieneEvidencia: boolean;
  registradoEn: string;
  registradoPor: string;
  estadoDeVerificacion: EstadoDeRevision;
  verificadoPor: string | null;
  verificadoEn: string | null;
  observacionDeVerificacion: string | null;
}

interface ConsultaDePagos {
  pagos: PagoConBilletera[];
  resumen: { pendientes: number; verificados: number; observados: number };
  pagina: number;
  paginas: number;
}

const RUTA = "/api/administracion/caja/pagos-digitales";

export function listarPagosConBilletera(filtros: URLSearchParams, senal: AbortSignal) {
  return enviarJson<ConsultaDePagos>(`${RUTA}?${filtros}`, "GET", undefined, senal);
}

export function guardarRevision(id: number, estado: DecisionDeRevision, observacion: string) {
  return enviarJson<unknown>(`${RUTA}/${id}/verificacion`, "POST", { estado, ...(observacion && { observacion }) });
}

export function rutaDeEvidenciaDePago(pagoId: number) {
  return `/api/recepcion/pagos/${pagoId}/evidencia`;
}
