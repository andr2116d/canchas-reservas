import type { APIRequestContext, APIResponse } from "@playwright/test";

const CAMBIO_MIENTRAS_SE_EDITABA = 409;
const TARIFA = /^\/api\/tarifas\/([A-Z_0-9]+)$/;

/** Las rutas de las reglas que se guardan sobre la versión leída. */
const CON_VERSIONES = [TARIFA, /^\/api\/plazo-de-pago$/, /^\/api\/adelanto$/, /^\/api\/ventana-de-llegada$/, /^\/api\/tope-de-turnos$/, /^\/api\/cancelacion\/regla$/, /^\/api\/horario$/, /^\/api\/datos-del-local$/];

export const tieneVersiones = (ruta: string) => CON_VERSIONES.some((patron) => patron.test(ruta));

type Consultada = { vigente?: { version?: number } | null; version?: number; tarifas?: { tipo: string; vigente?: { version?: number } }[] };

/** La versión vigente de la regla que se guarda en `ruta`; la de una tarifa se busca entre todas. */
async function versionVigente(request: APIRequestContext, ruta: string): Promise<number | null> {
  const tipo = TARIFA.exec(ruta)?.[1];
  const consultada = (await (await request.get(tipo ? "/api/tarifas" : ruta)).json()) as Consultada;
  if (tipo) return consultada.tarifas?.find((t) => t.tipo === tipo)?.vigente?.version ?? null;
  return (consultada.vigente ?? consultada).version ?? null;
}

/**
 * Guarda una regla del local (tarifas, horario, cancelación, adelanto, plazo, ventana, tope o
 * datos del local) como su pantalla: sobre la versión que rige. Si otra prueba la cambió justo
 * antes, vuelve a guardar sobre la versión que respondió el server.
 */
export async function guardarRegla(request: APIRequestContext, ruta: string, datos: object): Promise<APIResponse> {
  let versionLeida = await versionVigente(request, ruta);
  for (let intento = 1; ; intento++) {
    const respuesta = await request.put(ruta, { data: { ...datos, versionLeida } });
    if (respuesta.status() !== CAMBIO_MIENTRAS_SE_EDITABA || intento === 3) return respuesta;
    const datosDelConflicto = ((await respuesta.json()) as { datos?: { version?: number | null } }).datos;
    // Otro 409 (como el horario que deja reservas fuera) se devuelve tal cual.
    if (!datosDelConflicto || !("version" in datosDelConflicto)) return respuesta;
    versionLeida = datosDelConflicto.version ?? null;
  }
}
