import { enviarJson } from "@/compartido/api/enviar-json";
import type { LineaASuMedio } from "@/compartido/reservas/cancelacion";

interface DatosDelTurno {
  codigo: string;
  cancha: string;
  cliente: string;
  fecha: string;
  desde: string;
  hasta: string;
  adelanto: string;
  pagado: string;
  retenido: string;
  porDevolver: string;
  lineas: LineaASuMedio[] | null;
}

export type DetalleDeLaAusencia =
  | (DatosDelTurno & { tipo: "por-marcar" })
  | (DatosDelTurno & { tipo: "ausente"; marcadaEn: string; corregible: boolean });

export interface AusenciaMarcada {
  tipo: "marcada" | "ya-marcada";
  codigo: string;
  marcadaEn: string;
}

export interface AusenciaCorregida {
  tipo: "corregida";
  codigo: string;
  corregidaEn: string;
}

const ruta = (codigo: string) => `/api/reservas/${encodeURIComponent(codigo)}/ausencia`;

export function consultarAusencia(codigo: string, senal: AbortSignal) {
  return enviarJson<DetalleDeLaAusencia>(ruta(codigo), "GET", undefined, senal);
}

export function marcarAusencia(codigo: string) {
  return enviarJson<AusenciaMarcada>(ruta(codigo), "POST", {});
}

export function corregirAusencia(codigo: string, motivo: string) {
  return enviarJson<AusenciaCorregida>(`${ruta(codigo)}/correccion`, "POST", { motivo });
}
