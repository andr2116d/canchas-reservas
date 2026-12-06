import { expect, test } from "@playwright/test";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";

test("la cuenta del jugador va dentro de la web: la misma barra, el mismo pie y sin etiqueta de panel", async ({ page }) => {
  await registrarPorApi(page.request);

  await page.goto("/inicio");

  await expect(page.getByText("Jugador", { exact: true })).toHaveCount(0);
  const menu = page.getByRole("navigation", { name: "Principal" });
  await expect(menu.getByRole("link", { name: "Mi previa" })).toHaveAttribute("aria-current", "page");
  // Reservar es el botón de la barra en pantallas anchas y el centro de las secciones en el celular.
  await expect(page.getByRole("banner").getByRole("link", { name: "Reservar" })).toHaveAttribute("href", "/reservar");
  const pie = page.getByRole("contentinfo");
  await expect(pie.getByRole("link", { name: "Mis reservas" })).toBeVisible();
  await expect(pie.getByRole("link", { name: "Crear cuenta" })).toHaveCount(0);
});

test("mi previa invita a reservar si no hay partidos y la camiseta ofrece elegir un dorsal", async ({ page }) => {
  const jugador = await registrarPorApi(page.request);

  await page.goto("/inicio");

  await expect(page.getByRole("heading", { level: 1, name: `Hola, ${jugador.nombres}.` })).toBeVisible();
  await expect(page.getByText("No tienes partidos por jugar.")).toBeVisible();
  await expect(page.getByRole("img", { name: `Camiseta de ${jugador.nombres} ${jugador.apellidos}` })).toBeVisible();
  await page.getByRole("link", { name: "Reservar un turno" }).click();
  await expect(page).toHaveURL("/reservar");
});

test("la dirección vieja de reservar lleva a la página de reservar con lo elegido", async ({ page }) => {
  await registrarPorApi(page.request);

  await page.goto("/inicio/reservar?fecha=2030-01-01&desde=20:00&tipo=OTRO");

  await expect(page).toHaveURL("/reservar?fecha=2030-01-01&desde=20%3A00");
});
