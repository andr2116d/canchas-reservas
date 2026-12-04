import { expect, type Page, test } from "@playwright/test";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";
import { entrarComoRecepcion } from "../../soporte/recepcionistas-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";

const marca = (pagina: Page, destino: string) => pagina.getByRole("link", { name: `La Previa: ${destino}` });

test("la marca lleva a administración a su resumen, y desde la cuenta ve la página principal y vuelve", async ({ page }) => {
  await entrarComoAdministrador(page);
  await page.goto("/administracion/canchas");

  await marca(page, "ir al resumen").click();
  await expect(page).toHaveURL("/administracion");

  await page.getByRole("button", { name: "Mi cuenta" }).click();
  await page.getByRole("link", { name: "Ver la página principal" }).click();
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "Ir a mi panel" }).first().click();
  await expect(page).toHaveURL("/administracion");
});

test("la marca lleva a recepción a su agenda", async ({ page }) => {
  await entrarComoRecepcion(page);
  await page.goto("/recepcion/disponibilidad");

  await marca(page, "ir a la agenda").click();

  await expect(page).toHaveURL("/recepcion");
});

test("la marca lleva al jugador a la página principal, donde sigue con su cuenta en la misma barra", async ({ page, isMobile }) => {
  await registrarPorApi(page.request);
  await page.goto("/inicio/mis-reservas");

  await page.getByRole("banner").getByRole("link", { name: "La Previa, inicio" }).click();

  await expect(page).toHaveURL("/");
  await expect(page.getByRole("button", { name: "Mi cuenta" })).toBeVisible();
  if (isMobile) await page.getByRole("button", { name: "Menú" }).click();
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Mis reservas" }).click();
  await expect(page).toHaveURL("/inicio/mis-reservas");
});
