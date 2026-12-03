import { enviarJson } from "@/compartido/api/enviar-json";
import type { ResultadoEnVivo } from "./use-consulta-en-vivo";

/** Pide `ruta` con GET para una consulta en vivo; si se rechaza, da el primer motivo por campo o el general. */
export async function consultarEnVivo<T>(ruta: string, senal?: AbortSignal): Promise<ResultadoEnVivo<T>> {
  const respuesta = await enviarJson<T>(ruta, "GET", undefined, senal);
  if (respuesta.tipo === "aceptado") return { tipo: "consultado", valor: respuesta.cuerpo };
  const primerError = respuesta.tipo === "rechazado" ? Object.values(respuesta.errores)[0] : undefined;
  return { tipo: "error", mensaje: primerError ?? respuesta.mensaje };
}
