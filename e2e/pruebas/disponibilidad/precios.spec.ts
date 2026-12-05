import { expect, test } from "@playwright/test";
import { prepararElLocal } from "../../soporte/local-de-prueba";

test("la página de precios reparte el turno entre los que juegan, con el adelanto que calcula el server", async ({ page, browser }) => {
  await prepararElLocal(browser);
  await page.goto("/precios");
  const cuenta = page.getByRole("region", { name: "¿Cuánto pone cada uno?" });
  const resultado = cuenta.getByRole("status", { name: "Lo que pone cada uno" });
  await expect(resultado).toContainText("S/ 8.00");
  await expect(resultado).toContainText("Para separarS/ 40.00 · S/ 4.00 cada uno");

  await cuenta.getByRole("button", { name: "Un jugador menos" }).click();
  await page.getByRole("table", { name: "Precio de un turno por cancha, con IGV" }).getByRole("button", { name: "Fútbol 5 de día: S/ 60.00" }).click();

  await expect(resultado).toContainText("S/ 6.67");
  await expect(resultado).toContainText("Turno completoS/ 60.00");
});

test("la página de precios explica el cobro en proporción cuando un turno cruza a la noche", async ({ page, browser }) => {
  // El local de prueba abre a las 00:30 con turnos de 1 hora: el de 17:30 a 18:30 cruza a la noche.
  await prepararElLocal(browser);

  await page.goto("/precios");

  await expect(page.getByText("Un turno que empieza de día y termina de noche se cobra en proporción a cada franja.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Si cancelas" })).toBeVisible();
});
