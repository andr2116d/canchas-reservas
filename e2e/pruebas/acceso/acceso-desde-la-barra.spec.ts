import { expect, type Page, test } from "@playwright/test";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";

/** «Ingresar» desde la barra; en el celular va dentro del menú. */
async function ingresarDesdeLaBarra(pagina: Page, isMobile: boolean) {
  if (isMobile) {
    await pagina.getByRole("button", { name: "Menú" }).click();
    await pagina.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Ingresar" }).click();
    return;
  }
  await pagina.getByRole("banner").getByRole("link", { name: "Ingresar" }).click();
}

test("«Ingresar» de la barra abre la página completa de siempre, sin ventana", async ({ page, isMobile }) => {
  await page.goto("/reservar");

  await ingresarDesdeLaBarra(page, isMobile);

  await expect(page).toHaveURL("/iniciar-sesion");
  await expect(page.getByRole("heading", { level: 1, name: "Inicia sesión" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("la barra ofrece «Reservar» como botón y crear la cuenta queda en la página de ingresar", async ({ page, isMobile }) => {
  await page.goto("/");
  const barra = page.getByRole("banner");
  await expect(barra.getByRole("link", { name: "Crear cuenta" })).toHaveCount(0);

  await barra.getByRole("link", { name: "Reservar" }).click();

  await expect(page).toHaveURL("/reservar");
  await expect(barra.getByRole("link", { name: "Reservar" })).toHaveAttribute("aria-current", "page");
  await ingresarDesdeLaBarra(page, isMobile);
  await page.getByRole("link", { name: "Crea tu cuenta de jugador" }).click();
  await expect(page).toHaveURL("/registro");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("entrar directo a la dirección de ingresar muestra su página completa", async ({ page }) => {
  await page.goto("/iniciar-sesion");

  await expect(page.getByRole("heading", { level: 1, name: "Inicia sesión" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("el jugador entra por la página completa y al cerrar sesión vuelve a la página principal", async ({ page, browser }) => {
  const jugador = await registrarPorApi((await browser.newContext()).request);
  await page.goto("/iniciar-sesion");
  await page.getByLabel("Correo").fill(jugador.correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(jugador.contrasena);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `Hola, ${jugador.nombres}.` })).toBeVisible({ timeout: 20_000 });

  await page.getByRole("button", { name: "Mi cuenta" }).click();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();

  await expect(page).toHaveURL("/");
  await expect(page.getByRole("banner").getByRole("link", { name: "Reservar" })).toBeVisible();
});
