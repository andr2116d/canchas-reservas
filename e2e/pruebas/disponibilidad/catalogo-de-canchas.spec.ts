import { expect, test } from "@playwright/test";
import { type CanchasDelLocal, prepararElLocal } from "../../soporte/local-de-prueba";

test("el catálogo muestra cada cancha operativa con foto, descripción, precio y el botón para reservarla", async ({ page, browser }) => {
  const canchas: CanchasDelLocal = await prepararElLocal(browser);
  await page.goto("/canchas");

  await expect(page.getByRole("heading", { level: 1, name: "Nuestras canchas" })).toBeVisible();
  const uno = page.getByRole("article", { name: "Disp Uno" });
  await expect(uno.getByRole("img", { name: "Foto referencial de una cancha de fútbol 5" })).toBeVisible();
  await expect(uno).toContainText("Cancha de fútbol 5 con luz para jugar de día y de noche.");
  await expect(uno).toContainText("S/ 60.00");
  await expect(uno).toContainText("S/ 80.00");
  await expect(page.getByRole("article", { name: "Disp Dos" })).toContainText("solo con luz natural");
  await expect(page.getByRole("article", { name: "Disp Siete" })).toContainText("Precio por publicar");
  await expect(page.getByRole("article", { name: "Disp Apagada" })).toHaveCount(0);

  await uno.getByRole("link", { name: "Reservar Disp Uno" }).click();

  await expect(page).toHaveURL(new RegExp(`/reservar\\?tipo=FUTBOL_5&cancha=${canchas["Disp Uno"]}$`));
});

test("la barra del sitio lleva al catálogo de canchas", async ({ page }) => {
  await page.goto("/reservar");

  await page.getByRole("navigation").getByRole("link", { name: "Canchas" }).first().click();

  await expect(page).toHaveURL(/\/canchas$/);
});
