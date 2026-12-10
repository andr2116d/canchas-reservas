import { enviarJson } from "@/compartido/api/enviar-json";
import { guardarVersion, type ResultadoDeVersion } from "@/compartido/api/guardar-version";
import type { DatosDeLaRegla } from "../esquemas/regla.schema";
import type { Compensacion } from "./cancelacion";

export type ResultadoDeLaSimulacion =
  | { tipo: "simulada"; compensacion: Compensacion }
  | { tipo: "rechazada"; errores: Record<string, string> }
  | { tipo: "error"; mensaje: string };

/** Guarda la regla sobre la versión que se editó; si otra persona la cambió, trae su versión. */
export const guardarRegla = (datos: DatosDeLaRegla, versionLeida: number | null): Promise<ResultadoDeVersion> =>
  guardarVersion("/api/cancelacion/regla", { rangos: datos.rangos, versionLeida });

/** Pide al server lo que recibiría el jugador con la regla en edición, sin guardar nada. */
export async function simularCancelacion(
  datos: DatosDeLaRegla & { anticipo: string; pagado: string; minutosDeAnticipacion: number },
  senal?: AbortSignal,
): Promise<ResultadoDeLaSimulacion> {
  const respuesta = await enviarJson<Compensacion>("/api/cancelacion/simulacion", "POST", datos, senal);
  if (respuesta.tipo === "aceptado") return { tipo: "simulada", compensacion: respuesta.cuerpo };
  if (respuesta.tipo === "rechazado" && Object.keys(respuesta.errores).length > 0) {
    return { tipo: "rechazada", errores: respuesta.errores };
  }
  return { tipo: "error", mensaje: respuesta.mensaje };
}
