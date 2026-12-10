import { enviarJson } from "@/compartido/api/enviar-json";
import { type ResultadoDeAccion, resultadoDeAccion } from "@/compartido/api/resultado-de-accion";

export type ResultadoDelTope =
  | { tipo: "guardado"; cambio: boolean; version: number | null }
  | { tipo: "cambio-mientras-se-editaba"; turnos: number; version: number | null; errores: Record<string, string> }
  | Exclude<ResultadoDeAccion, { tipo: "hecho" }>;

const CAMBIO_MIENTRAS_SE_EDITABA = 409;

/** Guarda el tope sobre la versión que se editó; si otra persona lo cambió, trae el vigente. */
export async function guardarTope(datos: { turnos: string; versionLeida: number | null }): Promise<ResultadoDelTope> {
  const respuesta = await enviarJson<{ cambio: boolean; vigente: { version: number | null } }>("/api/tope-de-turnos", "PUT", datos);
  if (respuesta.tipo === "aceptado") return { tipo: "guardado", cambio: respuesta.cuerpo.cambio, version: respuesta.cuerpo.vigente.version };
  const vigente = respuesta.tipo === "rechazado" && respuesta.estado === CAMBIO_MIENTRAS_SE_EDITABA ? respuesta.datos : undefined;
  if (respuesta.tipo === "rechazado" && typeof vigente?.turnos === "number") {
    const version = typeof vigente.version === "number" ? vigente.version : null;
    return { tipo: "cambio-mientras-se-editaba", turnos: vigente.turnos, version, errores: respuesta.errores };
  }
  return resultadoDeAccion(respuesta) as Exclude<ResultadoDeAccion, { tipo: "hecho" }>;
}
