import { expect, type Page, test } from "@playwright/test";
import { registrarPorApi, unJugadorNuevo } from "../../soporte/jugador-de-prueba";

/** «Ingresar» o «Crear cuenta» desde la barra; en el celular, «Ingresar» va dentro del menú. */
async function abrirDesdeLaBarra(pagina: Page, enlace: "Ingresar" | "Crear cuenta", isMobile: boolean) {
  if (isMobile && enlace === "Ingresar") {
    await pagina.getByRole("button", { name: "Menú" }).click();
    await pagina.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Ingresar" }).click();
    return;
  }
  await pagina.getByRole("banner").getByRole("link", { name: enlace }).click();
}

test("ingresar se abre encima de la página sin salir de ella y Escape vuelve a donde estaba", async ({ page, isMobile }) => {
  await page.goto("/reservar");

  await abrirDesdeLaBarra(page, "Ingresar", isMobile);

  const ventana = page.getByRole("dialog", { name: "Inicia sesión" });
  await expect(ventana).toBeVisible();
  await expect(page).toHaveURL("/iniciar-sesion");
  await expect(page.getByRole("heading", { level: 1, name: "¿Cuándo juegan?" })).toBeAttached();
  await page.keyboard.press("Escape");
  await expect(ventana).toBeHidden();
  await expect(page).toHaveURL("/reservar");
});

test("entrar directo a la dirección de ingresar muestra su página completa", async ({ page }) => {
  await page.goto("/iniciar-sesion");

  await expect(page.getByRole("heading", { level: 1, name: "Inicia sesión" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("se inicia sesión desde la ventana, el jugador queda en su previa y la página responde", async ({ page, browser, isMobile }) => {
  const jugador = await registrarPorApi((await browser.newContext()).request);
  await page.goto("/");

  await abrirDesdeLaBarra(page, "Ingresar", isMobile);
  const ventana = page.getByRole("dialog", { name: "Inicia sesión" });
  await ventana.getByLabel("Correo").fill(jugador.correo);
  await ventana.getByLabel("Contraseña", { exact: true }).fill(jugador.contrasena);
  await ventana.getByRole("button", { name: "Iniciar sesión" }).click();

  await expect(page).toHaveURL("/inicio", { timeout: 20_000 });
  await expect(page.getByRole("heading", { level: 1, name: `Hola, ${jugador.nombres}.` })).toBeVisible();
  // La ventana cerrada no deja la página inerte: se puede tocar sin recargar.
  await page.getByRole("banner").getByRole("link", { name: /La Previa/ }).first().click({ timeout: 5_000 });
  await expect(page).toHaveURL("/");
});

test("una contraseña equivocada se avisa dentro de la ventana, sin cerrarla", async ({ page, browser, isMobile }) => {
  const jugador = await registrarPorApi((await browser.newContext()).request);
  await page.goto("/");

  await abrirDesdeLaBarra(page, "Ingresar", isMobile);
  const ventana = page.getByRole("dialog", { name: "Inicia sesión" });
  await ventana.getByLabel("Correo").fill(jugador.correo);
  await ventana.getByLabel("Contraseña", { exact: true }).fill("otra-clave-99");
  await ventana.getByRole("button", { name: "Iniciar sesión" }).click();

  await expect(ventana.getByRole("alert")).toContainText("Correo o contraseña incorrectos");
  await expect(ventana).toBeVisible();
});

test("crear la cuenta se abre en la ventana y la ficha se llena con el nombre y el dorsal", async ({ page, isMobile }) => {
  const jugador = unJugadorNuevo();
  await page.goto("/");

  await abrirDesdeLaBarra(page, "Crear cuenta", isMobile);
  const ventana = page.getByRole("dialog", { name: "Crea tu cuenta de jugador" });
  await ventana.getByLabel(/^Nombres/).fill(jugador.nombres);
  await ventana.getByLabel(/^Dorsal/).fill("10");

  await expect(ventana.getByTestId("ficha-nombres")).toHaveText(jugador.nombres);
  await expect(ventana.getByTestId("ficha-dorsal")).toHaveText("10");
  await ventana.getByRole("link", { name: "Inicia sesión" }).click();
  await expect(page.getByRole("dialog", { name: "Inicia sesión" })).toBeVisible();
});
