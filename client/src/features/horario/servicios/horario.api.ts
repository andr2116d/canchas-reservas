import { enviarJson } from "@/compartido/api/enviar-json";
import { leerGuardadoDeVersion, type ResultadoDeVersion } from "@/compartido/api/guardar-version";
import type { datosParaGuardar } from "../utilidades/datos-del-horario";

/** Una reserva por jugar que el horario nuevo ya no atiende, con quién avisar. */
export interface ReservaFueraDeHorario {
  codigo: string;
  cancha: string;
  fecha: string;
  desde: string;
  hasta: string;
  estado: string;
  titular: string;
  celular: string | null;
}

export type ResultadoDeGuardado = ResultadoDeVersion | { tipo: "reservas-fuera"; mensaje: string; reservas: readonly ReservaFueraDeHorario[] };

/**
 * Guarda el horario de la semana sobre la versión que se editó. Si deja reservas por jugar
 * fuera, el server no lo guarda y las devuelve, salvo que se envíe `confirmar`.
 */
export async function guardarHorario(datos: ReturnType<typeof datosParaGuardar>, versionLeida: number | null, confirmar = false): Promise<ResultadoDeGuardado> {
  const respuesta = await enviarJson<{ cambio: boolean; vigente?: { version?: number } }>("/api/horario", "PUT", { ...datos, versionLeida, ...(confirmar && { confirmar }) });
  const reservas = respuesta.tipo === "rechazado" ? respuesta.datos?.reservasFueraDeHorario : undefined;
  if (respuesta.tipo === "rechazado" && Array.isArray(reservas)) return { tipo: "reservas-fuera", mensaje: respuesta.mensaje, reservas: reservas as ReservaFueraDeHorario[] };
  return leerGuardadoDeVersion(respuesta);
}
