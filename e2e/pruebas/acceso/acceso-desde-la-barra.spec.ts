import { expect, type Page, test } from "@playwright/test";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";

/** «Ingresar» va a la vista en la barra de arriba, también en el celular. */
const ingresarDesdeLaBarra = (pagina: Page) => pagina.getByRole("banner").getByRole("link", { name: "Ingresar" }).click();

test("«Ingresar» de la barra abre la página completa de siempre, sin ventana", async ({ page }) => {
  await page.goto("/reservar");

  await ingresarDesdeLaBarra(page);

  await expect(page).toHaveURL("/iniciar-sesion");
  await expect(page.getByRole("heading", { level: 1, name: "Inicia sesión" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("la barra ofrece «Reservar» como botón y crear la cuenta queda en la página de ingresar", async ({ page }) => {
  await page.goto("/");
  const barra = page.getByRole("banner");
  await expect(barra.getByRole("link", { name: "Crear cuenta" })).toHaveCount(0);

  await barra.getByRole("link", { name: "Reservar" }).click();

  await expect(page).toHaveURL("/reservar");
  await expect(barra.getByRole("link", { name: "Reservar" })).toHaveAttribute("aria-current", "page");
  await ingresarDesdeLaBarra(page);
  await page.getByRole("link", { name: "Crea tu cuenta de jugador" }).click();
  await expect(page).toHaveURL("/registro");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("entrar directo a la dirección de ingresar muestra su página completa", async ({ page }) => {
  await page.goto("/iniciar-sesion");

  await expect(page.getByRole("heading", { level: 1, name: "Inicia sesión" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("la página de ingreso permite mostrar y ocultar la contraseña", async ({ page }) => {
  await page.goto("/iniciar-sesion");
  const contrasena = page.getByLabel("Contraseña", { exact: true });
  await contrasena.fill("una-clave-local");
  await expect(contrasena).toHaveAttribute("type", "password");

  await page.getByRole("button", { name: "Mostrar contraseña" }).click();
  await expect(contrasena).toHaveAttribute("type", "text");
  await expect(contrasena).toHaveValue("una-clave-local");
  await page.getByRole("button", { name: "Ocultar contraseña" }).click();
  await expect(contrasena).toHaveAttribute("type", "password");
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
