import { expect, type Page, test } from "@playwright/test";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";

/** «Ingresar» o «Crear cuenta» desde la barra; en el celular, «Ingresar» va dentro del menú. */
async function abrirDesdeLaBarra(pagina: Page, enlace: "Ingresar" | "Crear cuenta", isMobile: boolean) {
  if (isMobile && enlace === "Ingresar") {
    await pagina.getByRole("button", { name: "Menú" }).click();
    await pagina.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Ingresar" }).click();
    return;
  }
  await pagina.getByRole("banner").getByRole("link", { name: enlace }).click();
}

test("«Ingresar» de la barra abre la página completa de siempre, sin ventana", async ({ page, isMobile }) => {
  await page.goto("/reservar");

  await abrirDesdeLaBarra(page, "Ingresar", isMobile);

  await expect(page).toHaveURL("/iniciar-sesion");
  await expect(page.getByRole("heading", { level: 1, name: "Inicia sesión" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("«Crear cuenta» de la barra abre la página completa de registro", async ({ page, isMobile }) => {
  await page.goto("/");

  await abrirDesdeLaBarra(page, "Crear cuenta", isMobile);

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
  await expect(page.getByRole("banner").getByRole("link", { name: "Crear cuenta" })).toBeVisible();
});
