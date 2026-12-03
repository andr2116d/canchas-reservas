/** La página donde cualquiera elige un turno; con la cuenta de jugador, también lo separa. */
export const RUTA_DE_RESERVAR = "/reservar";

/** Lo que lleva la barra: reservar es su propia página; lo demás, partes de la portada desde cualquier página. */
export const SECCIONES_DE_LA_PORTADA = [
  { ruta: "/reservar", texto: "Reservar" },
  { ruta: "/#canchas", texto: "Canchas" },
  { ruta: "/#precios", texto: "Precios" },
  { ruta: "/#preguntas", texto: "Preguntas" },
  { ruta: "/#contacto", texto: "Contacto" },
] as const;

/** Con la cuenta de jugador, la barra del sitio lleva a reservar, a su previa y a sus reservas. */
export const SECCIONES_DEL_JUGADOR = [
  { ruta: "/reservar", texto: "Reservar" },
  { ruta: "/inicio", texto: "Mi previa" },
  { ruta: "/inicio/mis-reservas", texto: "Mis reservas" },
] as const;

/** Páginas legales que exige el marco legal, enlazadas desde el pie. */
export const PAGINAS_LEGALES = [
  { ruta: "/legal/terminos", texto: "Términos y condiciones" },
  { ruta: "/legal/privacidad", texto: "Política de privacidad" },
  { ruta: "/legal/cancelaciones", texto: "Cancelaciones y devoluciones" },
  { ruta: "/legal/cookies", texto: "Política de cookies" },
] as const;

export const RUTA_DEL_LIBRO_DE_RECLAMACIONES = "/libro-de-reclamaciones";
