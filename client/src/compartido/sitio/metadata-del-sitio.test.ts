import { describe, expect, it } from "vitest";
import { metadataDelSitio, MANIFIESTO_DEL_SITIO } from "./metadata-del-sitio";

describe("metadataDelSitio", () => {
  it("presenta el club con su nombre, qué ofrece y dónde, también al compartir el enlace", () => {
    const metadata = metadataDelSitio("https://laprevia.pe");

    expect(metadata.metadataBase).toEqual(new URL("https://laprevia.pe"));
    expect(metadata.title).toBe("La Previa · Canchas de fútbol 5 y 7 en Trujillo");
    expect(metadata.description).toMatch(/fútbol 5 o 7 en Trujillo/);
    expect(metadata.openGraph).toMatchObject({ type: "website", locale: "es_PE", siteName: "La Previa" });
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
  });

  it("sin la dirección pública no inventa una", () => {
    expect(metadataDelSitio(undefined).metadataBase).toBeUndefined();
  });

  it("el manifiesto instala la web con el logo y los colores del club", () => {
    expect(MANIFIESTO_DEL_SITIO).toMatchObject({ name: "La Previa", short_name: "La Previa", start_url: "/", theme_color: "#0e3b2e" });
    expect(MANIFIESTO_DEL_SITIO.icons?.map((icono) => icono.sizes)).toEqual(["192x192", "512x512"]);
  });
});
