import { consultarApiPrivada } from "@/compartido/sesion/sesion.servidor";

/** Una sesión abierta de la propia cuenta. */
export interface SesionDeLaCuenta {
  id: number;
  dispositivo: string | null;
  abiertaEn: string;
  ultimaActividadEn: string;
  actual: boolean;
}

async function consultar<T>(ruta: string, cookie: string): Promise<T[]> {
  const respuesta = await consultarApiPrivada(ruta, cookie);
  return respuesta.ok ? ((await respuesta.json()) as T[]) : [];
}

/** Las sesiones abiertas de quien consulta; vacío si no se pudieron leer. */
export const obtenerMisSesiones = (cookie: string) => consultar<SesionDeLaCuenta>("cuenta/sesiones", cookie);

/** Los últimos inicios de sesión de quien consulta. */
export const obtenerMisAccesos = (cookie: string) => consultar<{ ocurridoEn: string }>("cuenta/accesos", cookie);

/** Si el jugador acepta WhatsApp, con el final de su celular. */
export interface PermisoDeWhatsapp {
  acepta: boolean;
  desde: string | null;
  celular: string | null;
}

/** El permiso de WhatsApp del jugador; vacío si no se pudo leer. */
export async function obtenerPermisoDeWhatsapp(cookie: string): Promise<PermisoDeWhatsapp | null> {
  const respuesta = await consultarApiPrivada("cuenta/avisos-por-whatsapp", cookie);
  return respuesta.ok ? ((await respuesta.json()) as PermisoDeWhatsapp) : null;
}
