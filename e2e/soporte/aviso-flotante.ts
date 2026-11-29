import type { Page } from "@playwright/test";

/** El aviso flotante que confirma una acción del panel, buscado por su texto. */
export const avisoFlotante = (pagina: Page, texto: string | RegExp) => pagina.getByRole("status").filter({ hasText: texto });
