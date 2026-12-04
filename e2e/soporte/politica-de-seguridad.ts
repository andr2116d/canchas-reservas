import type { Page } from "@playwright/test";

/** Junta los avisos del navegador cuando la página rompe su política de contenido. */
export function vigilarLaPolitica(pagina: Page) {
  const violaciones: string[] = [];
  pagina.on("console", (mensaje) => {
    if (mensaje.text().includes("Content Security Policy")) violaciones.push(mensaje.text());
  });
  return violaciones;
}
