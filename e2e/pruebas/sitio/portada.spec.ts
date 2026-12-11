import { expect, type Page, test } from "@playwright/test";

// El título de los precios sale de las tarifas guardadas: desde cuánto pone cada uno.
const SECCIONES = ["Arma tu partido", "El local, desde arriba.", /^(Desde S\/ \d+\.\d{2} por persona\.|Pronto, nuestros precios\.)$/, "De la reserva al pitazo.", "Te esperamos."];
const PAGINAS_LEGALES = [
  { enlace: "Términos y condiciones", ruta: "/legal/terminos" },
  { enlace: "Política de privacidad", ruta: "/legal/privacidad" },
  { enlace: "Cancelaciones y devoluciones", ruta: "/legal/cancelaciones" },
  { enlace: "Política de cookies", ruta: "/legal/cookies" },
];

const pie = (pagina: Page) => pagina.getByRole("contentinfo");

const SECCIONES_DE_LA_BARRA = [
  { enlace: "Precios", ruta: "/precios", titulo: "Precios" },
  { enlace: "Preguntas", ruta: "/preguntas", titulo: "Preguntas frecuentes" },
  { enlace: "Contacto", ruta: "/contacto", titulo: "Contacto" },
  { enlace: "Canchas", ruta: "/canchas", titulo: "Nuestras canchas" },
];

const sinDesborde = async (pagina: Page) => {
  const [ancho, visible] = await pagina.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(ancho).toBeLessThanOrEqual(visible);
};

test("la portada presenta el club con sus secciones, sin ensanchar la página", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1, name: "Nos vemos en la cancha." })).toBeVisible();
  for (const seccion of SECCIONES) await expect(page.getByRole("heading", { level: 2, name: seccion })).toBeAttached();
  await sinDesborde(page);
});

test("Reservar conserva la barra de La Previa y la marca es el acceso al inicio", async ({ page }) => {
  await page.goto("/");
  const barra = page.getByRole("banner").filter({ has: page.getByRole("link", { name: "La Previa, inicio" }) });
  await barra.evaluate((elemento) => elemento.setAttribute("data-barra-original", ""));
  const reservar = barra.getByRole("link", { name: "Reservar", exact: true });

  await reservar.click();

  await expect(page).toHaveURL("/reservar", { timeout: 15_000 });
  await expect(barra).toHaveAttribute("data-barra-original", "");
  await expect(reservar).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 1, name: "¿Cuándo juegan?" })).toBeVisible();
  await sinDesborde(page);
  await expect(page.getByRole("main").getByRole("link", { name: "Volver al inicio" })).toHaveCount(0);
  await barra.getByRole("link", { name: "La Previa, inicio" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Nos vemos en la cancha." })).toBeVisible();
  await expect(page).toHaveURL("/");
});

test("en el celular las pestañas van abajo desde que carga y la marca arriba; en pantallas anchas todo va arriba", async ({ page, isMobile }) => {
  await page.goto("/precios");
  const secciones = page.getByRole("navigation", { name: "Principal" });
  const alto = page.viewportSize()!.height;

  await expect(secciones.getByRole("link", { name: "Precios" })).toHaveAttribute("aria-current", "page");
  const caja = (await secciones.boundingBox())!;
  if (isMobile) expect(caja.y + caja.height).toBeGreaterThan(alto * 0.85);
  else expect(caja.y).toBeLessThan(alto * 0.15);
  expect((await page.getByRole("banner").getByRole("link", { name: "La Previa, inicio" }).boundingBox())!.y).toBeLessThan(alto * 0.15);
  await expect(page.getByRole("button", { name: "Menú" })).toHaveCount(0);
  // Ingresar va en la barra en los dos tamaños; en el celular es la última pestaña.
  await expect(page.getByRole("banner").getByRole("link", { name: "Ingresar" })).toBeVisible();
});

for (const { enlace, ruta, titulo } of SECCIONES_DE_LA_BARRA) {
  test(`desde reservar, «${enlace}» de la barra abre su propia página`, async ({ page, isMobile }) => {
    await page.goto("/reservar");
    // En el celular la quinta pestaña es «Ingresar»: contacto queda en el pie.
    const donde = isMobile && ruta === "/contacto" ? page.getByRole("contentinfo") : page.getByRole("navigation", { name: "Principal" });

    await donde.getByRole("link", { name: enlace }).click();

    // Next cambia la dirección cuando llega la página nueva, que se arma con los datos del club.
    await expect(page).toHaveURL(ruta, { timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 1, name: titulo })).toBeInViewport();
    await sinDesborde(page);
  });
}

test("cada resumen de la portada lleva a su página completa", async ({ page }) => {
  for (const { enlace, ruta, titulo } of [
    { enlace: "Ver precios, cancelación y material que prestamos", ruta: "/precios", titulo: "Precios" },
    { enlace: "Ver todas las preguntas", ruta: "/preguntas", titulo: "Preguntas frecuentes" },
    { enlace: "Ver todos los datos de contacto", ruta: "/contacto", titulo: "Contacto" },
  ]) {
    await page.goto("/");
    await page.getByRole("main").getByRole("link", { name: enlace }).click();

    await expect(page).toHaveURL(ruta, { timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 1, name: titulo })).toBeVisible();
  }
});

test("la web lleva el logo del club y se comparte con su nombre, su descripción y una imagen", async ({ page, request }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("La Previa · Canchas de fútbol 5 y 7 en Trujillo");
  await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute("content", /opengraph-image/);
  await expect(page.locator('meta[property="og:locale"]').first()).toHaveAttribute("content", "es_PE");
  const icono = await page.locator('link[rel="icon"][type="image/svg+xml"]').getAttribute("href");
  expect((await request.get(icono!)).headers()["content-type"]).toContain("image/svg+xml");
  const manifiesto = await request.get(await page.locator('link[rel="manifest"]').getAttribute("href") ?? "");
  expect(await manifiesto.json()).toMatchObject({ name: "La Previa", theme_color: "#0e3b2e" });
  expect((await request.get("/iconos/icono-512.png")).ok()).toBe(true);
});

test("el pie enlaza cada página legal y cada una dice desde cuándo rige", async ({ page }) => {
  for (const { enlace, ruta } of PAGINAS_LEGALES) {
    await page.goto("/");
    await pie(page).getByRole("link", { name: enlace }).click();

    await expect(page).toHaveURL(ruta);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/^Vigente desde el \d+ de \w+ de \d{4}\.$/)).toBeVisible();
  }
  await expect(pie(page).getByRole("link", { name: /Libro de Reclamaciones/ })).toHaveAttribute("href", "/libro-de-reclamaciones");
  const medios = pie(page).getByRole("list", { name: "Medios de pago aceptados" });
  for (const marca of ["Visa", "Mastercard", "American Express", "Diners Club", "Yape"])
    await expect(medios.getByRole("img", { name: marca })).toBeVisible();
});

test.describe("aviso de cookies", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  const aviso = (pagina: Page) => pagina.getByRole("region", { name: "Tus cookies, tu decisión." });
  const preferencia = async (pagina: Page) => (await pagina.context().cookies()).find((c) => c.name === "preferencia_de_cookies")?.value;

  test("rechazar pesa lo mismo que aceptar y la elección se recuerda", async ({ page }) => {
    await page.goto("/");
    const rechazar = aviso(page).getByRole("button", { name: "Solo necesarias" });
    const aceptar = aviso(page).getByRole("button", { name: "Aceptar todas" });
    const [cajaRechazar, cajaAceptar] = [await rechazar.boundingBox(), await aceptar.boundingBox()];
    expect(cajaRechazar?.width).toBe(cajaAceptar?.width);
    expect(cajaRechazar?.height).toBe(cajaAceptar?.height);

    await rechazar.click();

    await expect(aviso(page)).toBeHidden();
    expect(await preferencia(page)).toBe("necesarias");
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(aviso(page)).toBeHidden();
  });

  test("acepta todas desde una página legal", async ({ page }) => {
    await page.goto("/legal/privacidad");

    await aviso(page).getByRole("button", { name: "Aceptar todas" }).click();

    await expect(aviso(page)).toBeHidden();
    expect(await preferencia(page)).toBe("todas");
  });

  test("se elige por tipo y se vuelve a abrir desde el pie para cambiarla", async ({ page }) => {
    await page.goto("/");
    await aviso(page).getByRole("button", { name: "Elegir cuáles" }).click();
    await expect(aviso(page).getByRole("checkbox", { name: /Necesarias/ })).toBeDisabled();
    await aviso(page).getByRole("checkbox", { name: /Medición/ }).check();
    await aviso(page).getByRole("button", { name: "Guardar mi elección" }).click();
    expect(await preferencia(page)).toBe("todas");

    await pie(page).getByRole("button", { name: "Preferencias de cookies" }).click();
    await aviso(page).getByRole("button", { name: "Solo necesarias" }).click();

    await expect(aviso(page)).toBeHidden();
    expect(await preferencia(page)).toBe("necesarias");
  });
});
