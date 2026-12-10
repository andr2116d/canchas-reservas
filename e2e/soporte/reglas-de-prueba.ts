import type { APIRequestContext, APIResponse } from "@playwright/test";

const CAMBIO_MIENTRAS_SE_EDITABA = 409;

/**
 * Guarda una regla del local (plazo, adelanto, ventana de check-in o tope) como su pantalla:
 * sobre la versión que rige. Si otra prueba la cambió justo antes, vuelve a guardar sobre la
 * versión que respondió el server.
 */
export async function guardarRegla(request: APIRequestContext, ruta: string, datos: object): Promise<APIResponse> {
  const consultada = (await (await request.get(ruta)).json()) as { vigente?: { version?: number } | null; version?: number };
  let versionLeida = (consultada.vigente ?? consultada).version ?? null;
  for (let intento = 1; ; intento++) {
    const respuesta = await request.put(ruta, { data: { ...datos, versionLeida } });
    if (respuesta.status() !== CAMBIO_MIENTRAS_SE_EDITABA || intento === 3) return respuesta;
    versionLeida = ((await respuesta.json()) as { datos: { version: number | null } }).datos.version;
  }
}
