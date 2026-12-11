import path from "node:path";
import type { NextConfig } from "next";

const apiUrl = process.env.API_URL ?? "http://localhost:3001";
const enDesarrollo = process.env.NODE_ENV !== "production";

// Todo se sirve desde el mismo origen (fuentes locales, API por /api). Next inyecta scripts en
// línea para hidratar: un nonce obligaría a renderizar cada página en el server, así que se
// permite 'unsafe-inline'. En desarrollo, la recarga en caliente necesita eval y websockets.
// Culqi: con el formulario propio, el navegador crea los tokens de pago en secure.culqi.com; con
// Checkout Custom, la biblioteca de js.culqi.com monta el formulario oficial en un marco de
// checkoutview.culqi.com, que crea el token por su cuenta. La verificación del banco de la
// tarjeta (3DS) carga su biblioteca desde 3ds.culqi.com. Esa biblioteca toma la huella antifraude
// del dispositivo con scripts, imágenes y ventanas de ThreatMetrix y de Niubiz, y una hoja de
// animaciones de cdnjs: se permite solo su carpeta o archivo, y las ventanas por dominio (no leen la página).
const CULQI_TOKENS = "https://secure.culqi.com";
const CULQI_CHECKOUT = "https://js.culqi.com/checkout-js";
const MARCO_DE_CULQI = "https://checkoutview.culqi.com";
const CULQI_3DS = "https://3ds.culqi.com";
// Al terminar el desafío del banco, la ventana pasa por la API de Culqi antes de volver al sitio.
const CULQI_VUELTA_DEL_BANCO = "https://api.culqi.com/cybersource_challenge_returned";
// ThreatMetrix reparte la huella entre subdominios variables de online-metrix.net.
const HUELLA_ANTIFRAUDE = ["https://*.online-metrix.net", "https://m.vnforapps.com/fp/", "https://m.vnforapps.com/tags.js"].join(" ");
const VENTANAS_ANTIFRAUDE = "https://*.online-metrix.net https://m.vnforapps.com";
// La verificación del banco la hace Cardinal Commerce: envía un formulario oculto a su ventana
// (cardinaltrusted.com en pruebas, cardinalcommerce.com en producción).
const VERIFICACION_DEL_BANCO = "https://*.cardinaltrusted.com https://*.cardinalcommerce.com";
const ANIMACIONES_DE_3DS = "https://cdnjs.cloudflare.com/ajax/libs/animate.css/4.1.1/animate.min.css";
const RUTA_DE_VUELTA_DEL_BANCO = "/verificacion-del-banco";
const POLITICA_DE_CONTENIDO = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${CULQI_CHECKOUT} ${CULQI_3DS} ${HUELLA_ANTIFRAUDE}${enDesarrollo ? " 'unsafe-eval'" : ""}`,
  `style-src 'self' 'unsafe-inline' ${ANIMACIONES_DE_3DS}`,
  `img-src 'self' data: blob: ${HUELLA_ANTIFRAUDE}`,
  "font-src 'self'",
  `connect-src 'self' ${CULQI_TOKENS} ${CULQI_3DS} ${HUELLA_ANTIFRAUDE} ${VERIFICACION_DEL_BANCO}${enDesarrollo ? " ws:" : ""}`,
  `frame-src 'self' ${MARCO_DE_CULQI} ${CULQI_3DS} ${CULQI_VUELTA_DEL_BANCO} ${VENTANAS_ANTIFRAUDE} ${VERIFICACION_DEL_BANCO}`,
  "object-src 'none'",
  "base-uri 'self'",
  `form-action 'self' ${VERIFICACION_DEL_BANCO}`,
  "frame-ancestors 'none'",
].join("; ");

const CABECERAS_DE_SEGURIDAD = [
  { key: "Content-Security-Policy", value: POLITICA_DE_CONTENIDO },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ...(enDesarrollo ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  // Las pruebas de punta a punta compilan en otra carpeta para no pisar el servidor de desarrollo.
  distDir: process.env.CARPETA_DE_BUILD ?? ".next",
  // La imagen de Docker usa la salida standalone; en local y en las pruebas se usa next start.
  ...(process.env.SALIDA_STANDALONE && {
    output: "standalone" as const,
    outputFileTracingRoot: path.join(__dirname, ".."),
  }),
  // Evita que next dev agregue archivos de instrucciones al proyecto.
  agentRules: false,
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    instantInsights: { validationLevel: "manual-warning" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: CABECERAS_DE_SEGURIDAD },
      // La ventana del banco vuelve a esta ruta dentro de un iframe de la página de pago: solo ella
      // se deja mostrar en un iframe, y solo del mismo sitio. La última regla manda.
      {
        source: RUTA_DE_VUELTA_DEL_BANCO,
        headers: [
          { key: "Content-Security-Policy", value: POLITICA_DE_CONTENIDO.replace("frame-ancestors 'none'", "frame-ancestors 'self'") },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },
};

export default nextConfig;
