import { enviarJson } from "@/compartido/api/enviar-json";

export interface RevisionDelCierre {
  codigo: string;
  checkInEn: string | null;
  fin: string;
  ahora: string;
  puedeEditarHora: boolean;
  faltantes: Record<string, string>;
}

export interface TurnoFinalizado {
  finReal: string;
  finalizadaEn: string;
}

const ruta = (codigo: string) => `/api/recepcion/reservas/${encodeURIComponent(codigo)}/finalizacion`;

export const revisarCierre = (codigo: string, senal?: AbortSignal) =>
  enviarJson<RevisionDelCierre>(ruta(codigo), "GET", undefined, senal);

export const confirmarCierre = (codigo: string, finReal?: string) =>
  enviarJson<TurnoFinalizado>(ruta(codigo), "POST", { finReal });
