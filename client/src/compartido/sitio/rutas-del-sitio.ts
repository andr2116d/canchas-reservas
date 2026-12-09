/** La página donde cualquiera elige un turno; con la cuenta de jugador, también lo separa. */
export const RUTA_DE_RESERVAR = "/reservar";

/** El dibujo que acompaña a cada sección en la barra de abajo del celular. */
export type IconoDeSeccion = "canchas" | "precios" | "reservar" | "preguntas" | "contacto" | "mi-previa" | "mis-reservas" | "ingresar" | "panel";

export interface SeccionDelSitio {
  ruta: string;
  texto: string;
  icono: IconoDeSeccion;
  /** Solo en la barra de arriba (pantallas anchas) o solo en la de pestañas del celular. */
  en?: "arriba" | "abajo";
}

// En pantallas anchas reservar es el botón destacado de la barra: entre las secciones va solo en el celular.
const RESERVAR: SeccionDelSitio = { ruta: RUTA_DE_RESERVAR, texto: "Reservar", icono: "reservar", en: "abajo" };

/** Lo que se consulta desde la barra, cada sección en su página. */
export const SECCIONES_DEL_SITIO: readonly SeccionDelSitio[] = [
  { ruta: "/canchas", texto: "Canchas", icono: "canchas" },
  { ruta: "/precios", texto: "Precios", icono: "precios" },
  { ruta: "/preguntas", texto: "Preguntas", icono: "preguntas" },
  { ruta: "/contacto", texto: "Contacto", icono: "contacto" },
];

/**
 * Sin cuenta, en el celular reservar va al centro y la quinta pestaña es «Ingresar»; contacto queda
 * en la barra de arriba de las pantallas anchas, en el pie y en las preguntas.
 */
export const SECCIONES_SIN_CUENTA: readonly SeccionDelSitio[] = [
  ...SECCIONES_DEL_SITIO.slice(0, 2),
  RESERVAR,
  SECCIONES_DEL_SITIO[2],
  { ...SECCIONES_DEL_SITIO[3], en: "arriba" },
];

/** Con la cuenta de jugador: su previa, sus reservas y reservar, al centro antes de avisos y cuenta. */
export const SECCIONES_DEL_JUGADOR: readonly SeccionDelSitio[] = [
  { ruta: "/inicio", texto: "Mi previa", icono: "mi-previa" },
  { ruta: "/inicio/mis-reservas", texto: "Mis reservas", icono: "mis-reservas" },
  RESERVAR,
];

/** Páginas legales que exige el marco legal, enlazadas desde el pie. */
export const PAGINAS_LEGALES = [
  { ruta: "/legal/terminos", texto: "Términos y condiciones" },
  { ruta: "/legal/privacidad", texto: "Política de privacidad" },
  { ruta: "/legal/cancelaciones", texto: "Cancelaciones y devoluciones" },
  { ruta: "/legal/cookies", texto: "Política de cookies" },
] as const;

export const RUTA_DEL_LIBRO_DE_RECLAMACIONES = "/libro-de-reclamaciones";
