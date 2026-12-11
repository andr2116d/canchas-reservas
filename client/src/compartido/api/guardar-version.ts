import { enviarJson, type RespuestaDeLaApi } from "./enviar-json";
import { type ErroresPorCampo, type ResultadoDeAccion, resultadoDeAccion } from "./resultado-de-accion";

/**
 * Guardado de una regla del local con versiones: `cambio` es falso si ya tenía esos valores y
 * `version` es la que rige al terminar. Si otra persona guardó otra mientras se editaba, trae
 * su versión para volver a intentar sobre ella.
 */
export type ResultadoDeVersion =
  | { tipo: "guardado"; cambio: boolean; version: number | null }
  | { tipo: "cambio-mientras-se-editaba"; version: number | null; mensaje: string; errores: ErroresPorCampo }
  | Exclude<ResultadoDeAccion, { tipo: "hecho" }>;

type RespuestaDelGuardado = RespuestaDeLaApi<{ cambio: boolean; vigente?: { version?: number | null } | null }>;

const CAMBIO_MIENTRAS_SE_EDITABA = 409;

const versionDe = (valor: unknown): number | null => (typeof valor === "number" ? valor : null);

/** Traduce la respuesta de un `PUT` de una regla con versiones. */
export function leerGuardadoDeVersion(respuesta: RespuestaDelGuardado): ResultadoDeVersion {
  if (respuesta.tipo === "aceptado") return { tipo: "guardado", cambio: respuesta.cuerpo.cambio, version: versionDe(respuesta.cuerpo.vigente?.version) };
  if (respuesta.tipo === "rechazado" && respuesta.estado === CAMBIO_MIENTRAS_SE_EDITABA && respuesta.datos && "version" in respuesta.datos) {
    return { tipo: "cambio-mientras-se-editaba", version: versionDe(respuesta.datos.version), mensaje: respuesta.mensaje, errores: respuesta.errores };
  }
  return resultadoDeAccion(respuesta) as Exclude<ResultadoDeAccion, { tipo: "hecho" }>;
}

/** Guarda una versión nueva con `PUT`: si los valores no cambiaron, el server no la crea. */
export async function guardarVersion(ruta: string, datos: object): Promise<ResultadoDeVersion> {
  return leerGuardadoDeVersion(await enviarJson(ruta, "PUT", datos));
}
