/** La página donde cualquiera elige un turno; con la cuenta de jugador, también lo separa. */
export const RUTA_DE_RESERVAR = "/reservar";

/** El dibujo que acompaña a cada sección en la barra de abajo del celular. */
export type IconoDeSeccion = "canchas" | "precios" | "reservar" | "preguntas" | "contacto" | "mi-previa" | "mis-reservas";

export interface SeccionDelSitio {
  ruta: string;
  texto: string;
  icono: IconoDeSeccion;
}

const RESERVAR: SeccionDelSitio = { ruta: RUTA_DE_RESERVAR, texto: "Reservar", icono: "reservar" };

/** Lo que se consulta desde la barra, cada sección en su página. */
export const SECCIONES_DEL_SITIO: readonly SeccionDelSitio[] = [
  { ruta: "/canchas", texto: "Canchas", icono: "canchas" },
  { ruta: "/precios", texto: "Precios", icono: "precios" },
  { ruta: "/preguntas", texto: "Preguntas", icono: "preguntas" },
  { ruta: "/contacto", texto: "Contacto", icono: "contacto" },
];

/**
 * Sin cuenta, reservar va al centro de las secciones. En pantallas anchas se esconde de ellas,
 * porque la barra lo ofrece aparte como botón.
 */
export const SECCIONES_SIN_CUENTA: readonly SeccionDelSitio[] = [...SECCIONES_DEL_SITIO.slice(0, 2), RESERVAR, ...SECCIONES_DEL_SITIO.slice(2)];

/** Con la cuenta de jugador, la barra lleva a su previa, a reservar (al centro) y a sus reservas. */
export const SECCIONES_DEL_JUGADOR: readonly SeccionDelSitio[] = [
  { ruta: "/inicio", texto: "Mi previa", icono: "mi-previa" },
  RESERVAR,
  { ruta: "/inicio/mis-reservas", texto: "Mis reservas", icono: "mis-reservas" },
];

/** Páginas legales que exige el marco legal, enlazadas desde el pie. */
export const PAGINAS_LEGALES = [
  { ruta: "/legal/terminos", texto: "Términos y condiciones" },
  { ruta: "/legal/privacidad", texto: "Política de privacidad" },
  { ruta: "/legal/cancelaciones", texto: "Cancelaciones y devoluciones" },
  { ruta: "/legal/cookies", texto: "Política de cookies" },
] as const;

export const RUTA_DEL_LIBRO_DE_RECLAMACIONES = "/libro-de-reclamaciones";
