import type { Rol } from "../sesion/destino-de-sesion";

export interface Seccion {
  ruta: string;
  texto: string;
  /** Un número junto al texto, como las hojas de reclamación por responder. */
  contador?: "reclamos";
}

/** Nombre del panel de cada rol, tal como se muestra en la barra. */
export const NOMBRE_DEL_PANEL: Record<Rol, string> = {
  JUGADOR: "Jugador",
  RECEPCIONISTA: "Recepción",
  ADMINISTRADOR: "Administración",
};

/** Secciones de cada panel. La primera es el inicio del rol. */
export const SECCIONES_DEL_PANEL: Record<Rol, Seccion[]> = {
  JUGADOR: [
    { ruta: "/inicio", texto: "Inicio" },
    { ruta: "/reservar", texto: "Reservar" },
    { ruta: "/inicio/mis-reservas", texto: "Mis reservas" },
  ],
  RECEPCIONISTA: [
    { ruta: "/recepcion", texto: "Agenda" },
    { ruta: "/recepcion/disponibilidad", texto: "Disponibilidad" },
    { ruta: "/recepcion/cancelaciones", texto: "Cancelaciones" },
    { ruta: "/recepcion/caja", texto: "Mi caja" },
  ],
  ADMINISTRADOR: [
    { ruta: "/administracion", texto: "Resumen" },
    { ruta: "/administracion/agenda", texto: "Agenda" },
    { ruta: "/administracion/caja", texto: "Caja" },
    { ruta: "/administracion/cancelaciones", texto: "Cancelaciones" },
    { ruta: "/administracion/reclamos", texto: "Reclamos", contador: "reclamos" },
  ],
};

/** Secciones menos frecuentes agrupadas en el menú «Configuración» de la barra. */
export const SECCIONES_DE_CONFIGURACION: Partial<Record<Rol, Seccion[]>> = {
  ADMINISTRADOR: [
    { ruta: "/administracion/reglas-de-reserva", texto: "Reglas de reserva" },
    { ruta: "/administracion/canchas", texto: "Canchas" },
    { ruta: "/administracion/adicionales", texto: "Adicionales" },
    { ruta: "/administracion/recepcionistas", texto: "Recepcionistas" },
    { ruta: "/administracion/datos-del-local", texto: "Datos del local" },
    { ruta: "/administracion/historial", texto: "Historial de cambios" },
  ],
};

/** La página principal de la web pública (la portada). */
export const RUTA_DE_LA_PORTADA = "/";

/**
 * A dónde lleva la marca de la barra. Al personal, a su inicio; al jugador, a la página principal, porque
 * su cuenta es parte de la misma web y no un panel aparte.
 */
export const DESTINO_DE_LA_MARCA: Record<Rol, { ruta: string; texto: string }> = {
  JUGADOR: { ruta: RUTA_DE_LA_PORTADA, texto: "Ir a la página principal" },
  RECEPCIONISTA: { ruta: SECCIONES_DEL_PANEL.RECEPCIONISTA[0].ruta, texto: "Ir a la agenda" },
  ADMINISTRADOR: { ruta: SECCIONES_DEL_PANEL.ADMINISTRADOR[0].ruta, texto: "Ir al resumen" },
};

/** Cuenta propia, dentro del panel de cada rol. */
export const RUTA_DE_LA_CUENTA: Record<Rol, string> = {
  JUGADOR: "/inicio/cuenta",
  RECEPCIONISTA: "/recepcion/cuenta",
  ADMINISTRADOR: "/administracion/cuenta",
};

/** Opciones del menú de la cuenta de cada rol; «Cerrar sesión» va siempre al final. */
export const OPCIONES_DE_LA_CUENTA: Record<Rol, Seccion[]> = {
  JUGADOR: [
    { ruta: RUTA_DE_LA_CUENTA.JUGADOR, texto: "Ver mi cuenta" },
    { ruta: "/inicio/reclamos", texto: "Mis reclamos" },
  ],
  RECEPCIONISTA: [{ ruta: RUTA_DE_LA_CUENTA.RECEPCIONISTA, texto: "Ver mi cuenta" }],
  ADMINISTRADOR: [{ ruta: RUTA_DE_LA_CUENTA.ADMINISTRADOR, texto: "Ver mi cuenta" }],
};

/** Todas las secciones que pertenecen al panel del rol (operativas y de configuración). */
export function todasLasSeccionesDelPanel(rol: Rol): Seccion[] {
  return [...SECCIONES_DEL_PANEL[rol], ...(SECCIONES_DE_CONFIGURACION[rol] ?? [])];
}

/** El inicio del rol solo está activo en su ruta exacta; las demás, también en sus subrutas. */
export function esSeccionActual(seccion: Seccion, inicio: string, rutaActual: string): boolean {
  if (seccion.ruta === inicio) return rutaActual === inicio;
  return rutaActual === seccion.ruta || rutaActual.startsWith(seccion.ruta + "/");
}
