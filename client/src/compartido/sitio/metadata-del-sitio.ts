import type { Metadata, MetadataRoute } from "next";

const TITULO = "La Previa · Canchas de fútbol 5 y 7 en Trujillo";
const DESCRIPCION =
  "Reserva en línea tu cancha de fútbol 5 o 7 en Trujillo: turnos libres en tiempo real y el precio final, con IGV, a la vista.";
export const COLOR_DEL_CLUB = "#0e3b2e";

/**
 * Título, descripción y vista previa de la web al compartirla. Las imágenes del enlace
 * necesitan la dirección pública; sin ella, Next las deja con rutas relativas.
 */
export function metadataDelSitio(urlPublica: string | undefined): Metadata {
  return {
    metadataBase: urlPublica ? new URL(urlPublica) : undefined,
    title: TITULO,
    description: DESCRIPCION,
    applicationName: "La Previa",
    openGraph: { type: "website", locale: "es_PE", siteName: "La Previa", title: TITULO, description: DESCRIPCION },
    twitter: { card: "summary_large_image", title: TITULO, description: DESCRIPCION },
  };
}

/** Lo que usa el celular para instalar la web: nombre, logo y colores del club. */
export const MANIFIESTO_DEL_SITIO: MetadataRoute.Manifest = {
  name: "La Previa",
  short_name: "La Previa",
  description: DESCRIPCION,
  lang: "es-PE",
  start_url: "/",
  display: "standalone",
  background_color: "#fbfcf8",
  theme_color: COLOR_DEL_CLUB,
  icons: [
    { src: "/iconos/icono-192.png", sizes: "192x192", type: "image/png" },
    { src: "/iconos/icono-512.png", sizes: "512x512", type: "image/png" },
  ],
};
