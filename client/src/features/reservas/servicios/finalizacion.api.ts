import { enviarJson } from "@/compartido/api/enviar-json";

export interface RangoDeTurno {
  inicio: string;
  fin: string;
}

export interface TurnoDelCierre extends RangoDeTurno {
  sinEmpezar: boolean;
}

export interface RevisionDelCierre {
  codigo: string;
  checkInEn: string | null;
  fin: string;
  ahora: string;
  puedeEditarHora: boolean;
  turnos?: TurnoDelCierre[];
  turnosPorLiberar?: RangoDeTurno[];
  faltantes: Record<string, string>;
}

export interface TurnoFinalizado {
  finReal: string;
  finalizadaEn: string;
  turnosLiberados?: RangoDeTurno[];
}

export interface OpcionesDeCierre {
  finVisto?: string;
  finReal?: string;
  liberarTurnos?: boolean;
  liberarDesde?: string;
}

const ruta = (codigo: string) => `/api/recepcion/reservas/${encodeURIComponent(codigo)}/finalizacion`;

export const revisarCierre = (codigo: string, senal?: AbortSignal) =>
  enviarJson<RevisionDelCierre>(ruta(codigo), "GET", undefined, senal);

export const confirmarCierre = (codigo: string, opciones?: string | OpcionesDeCierre) => {
  const cuerpo: OpcionesDeCierre = typeof opciones === "string" ? { finReal: opciones } : (opciones ?? {});
  return enviarJson<TurnoFinalizado>(ruta(codigo), "POST", cuerpo);
};
