import { expect, test } from "@playwright/test";
import { type CanchasDelLocal, fechaDeLima, prepararElLocal } from "../../soporte/local-de-prueba";
import { diaLargo, horaDeInicio, tuTurno } from "../../soporte/mapa-de-prueba";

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

test("al reservar desde el catálogo, la página busca esa cancha y la mantiene al cambiar de día", async ({ page, browser }) => {
  await prepararElLocal(browser);
  await page.goto("/canchas");

  // «Disp Dos» no es la que se sugiere sola: la página tiene que buscarla.
  await page.getByRole("article", { name: "Disp Dos" }).getByRole("link", { name: "Reservar Disp Dos" }).click();
  await expect(page).toHaveURL(/\/reservar\?/);
  // Mañana tiene turnos de día a cualquier hora en que corra la prueba (Disp Dos no tiene luz).
  await page.getByRole("group", { name: "Fecha" }).getByRole("button", { name: diaLargo(fechaDeLima(1)), exact: true }).click();
  await horaDeInicio(page, "11:30").click();

  await expect(tuTurno(page)).toContainText("Disp Dos", { timeout: 15_000 });
});

test("la barra del sitio lleva al catálogo de canchas", async ({ page }) => {
  await page.goto("/reservar");

  await page.getByRole("navigation").getByRole("link", { name: "Canchas" }).first().click();

  await expect(page).toHaveURL(/\/canchas$/);
});
