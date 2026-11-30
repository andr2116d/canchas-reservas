import { enviarJson } from "@/compartido/api/enviar-json";

/** La reserva que se pasa de cancha y las canchas del mismo tipo que sirven para su turno. */
export interface OpcionesDeReubicacion {
  reserva: {
    codigo: string;
    estado: string;
    cliente: string;
    cancha: string;
    fecha: string;
    desde: string;
    hasta: string;
  };
  canchas: { id: number; nombre: string; tieneIluminacion: boolean }[];
}

export interface ReubicacionRealizada {
  tipo: "reubicada";
  codigo: string;
  canchaAnterior: string;
  canchaNueva: string;
  reubicadaEn: string;
}

const ruta = (codigo: string) => `/api/recepcion/reservas/${encodeURIComponent(codigo)}/reubicacion`;

export function consultarReubicacion(codigo: string, senal: AbortSignal) {
  return enviarJson<OpcionesDeReubicacion>(ruta(codigo), "GET", undefined, senal);
}

export function reubicarReserva(codigo: string, canchaId: number, motivo: string) {
  return enviarJson<ReubicacionRealizada>(ruta(codigo), "POST", { canchaId, motivo });
}
