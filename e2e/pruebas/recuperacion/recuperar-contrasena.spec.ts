import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";
import {
  AVISO_DE_CAMBIO,
  codigoDelEnlace,
  correosRecibidos,
  ENLACE_INVALIDO,
  enlacesRecibidos,
  MENSAJE_DEL_PEDIDO,
  vencerEnlace,
} from "../../soporte/recuperacion-de-prueba";

const NUEVA = "golazo2026";

/** Un jugador registrado, con su sesión abierta en `page.request`. */
async function unJugador(page: Page) {
  return registrarPorApi(page.request);
}

async function pedirEnlace(page: Page, correo: string) {
  await page.goto("/recuperar-contrasena");
  await page.getByLabel("Correo").fill(correo);
  await page.getByRole("button", { name: "Enviar enlace" }).click();
  await expect(page.getByRole("status")).toContainText(MENSAJE_DEL_PEDIDO);
}

async function elegirContrasena(page: Page, contrasena: string, confirmacion = contrasena) {
  await page.getByLabel(/^Contraseña nueva/).fill(contrasena);
  await page.getByLabel(/^Confirma la contraseña/).fill(confirmacion);
  await page.getByRole("button", { name: "Cambiar contraseña" }).click();
}

async function iniciar(page: Page, correo: string, contrasena: string) {
  await page.goto("/iniciar-sesion");
  await page.getByLabel("Correo").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(contrasena);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
}

test("1. «Olvidé mi contraseña» en el inicio de sesión pide el correo registrado", async ({ page }) => {
  await page.goto("/iniciar-sesion");

  await page.getByRole("link", { name: "Olvidé mi contraseña" }).click();

  await expect(page).toHaveURL("/recuperar-contrasena");
  await expect(page.getByRole("heading", { name: "Recupera tu contraseña" })).toBeVisible();
  await expect(page.getByLabel("Correo")).toBeVisible();
});

test("2. responde lo mismo, exista o no la cuenta", async ({ page }) => {
  const jugador = await unJugador(page);
  await page.request.delete("/api/sesiones/actual");

  await pedirEnlace(page, jugador.correo);
  await pedirEnlace(page, `nadie.${randomUUID()}@prueba.pe`);

  await expect(page.getByRole("status")).toHaveText(MENSAJE_DEL_PEDIDO);
});

test("3 y 4. al jugador le llega un enlace con el código después de «#», que sirve una sola vez", async ({ page }) => {
  const jugador = await unJugador(page);
  await page.request.delete("/api/sesiones/actual");
  await pedirEnlace(page, jugador.correo);

  const [enlace] = await enlacesRecibidos(page.request, jugador.correo);

  expect(enlace).toMatch(/^http:\/\/localhost:\d+\/restablecer-contrasena#[\w-]{40,}$/);
  expect(enlace).not.toContain("?");
  await page.goto(enlace);
  await elegirContrasena(page, NUEVA);
  await expect(page.getByRole("status")).toContainText("Cambiaste tu contraseña");
  await page.goto(enlace);
  // Mismo camino y solo cambia lo que va después de «#»: no es una carga nueva, así que se recarga.
  await page.reload();
  await elegirContrasena(page, NUEVA);
  await expect(page.getByRole("main").getByRole("alert")).toContainText(ENLACE_INVALIDO);
});

test("5. elige una contraseña nueva con las reglas y el indicador del registro, y entra con ella", async ({ page }) => {
  const jugador = await unJugador(page);
  await page.request.delete("/api/sesiones/actual");
  await pedirEnlace(page, jugador.correo);
  const [enlace] = await enlacesRecibidos(page.request, jugador.correo);
  await page.goto(enlace);

  await page.getByLabel(/^Contraseña nueva/).fill("123456789a");
  await expect(page.getByText(/Seguridad de la contraseña: Débil/)).toBeVisible();
  await elegirContrasena(page, "corta1");
  await expect(page.getByText("La contraseña debe tener al menos 8 caracteres.")).toBeVisible();
  await elegirContrasena(page, "sinnumeros");
  await expect(page.getByText("La contraseña debe incluir al menos un número.")).toBeVisible();
  await elegirContrasena(page, NUEVA, "otra2026xx");
  await expect(page.getByText("Las contraseñas deben coincidir.")).toBeVisible();
  await elegirContrasena(page, NUEVA);

  await expect(page.getByRole("status")).toContainText("Cambiaste tu contraseña");
  await iniciar(page, jugador.correo, jugador.contrasena);
  await expect(page.getByRole("main").getByRole("alert")).toContainText("incorrectos");
  await iniciar(page, jugador.correo, NUEVA);
  await expect(page).toHaveURL("/inicio", { timeout: 20_000 });
});

test("6. un enlace usado, vencido o reemplazado no deja cambiar la contraseña y ofrece pedir otro", async ({ page }) => {
  const jugador = await unJugador(page);
  await page.request.delete("/api/sesiones/actual");

  await pedirEnlace(page, jugador.correo);
  const [reemplazado] = await enlacesRecibidos(page.request, jugador.correo);
  await pedirEnlace(page, jugador.correo);
  const [vigente] = await enlacesRecibidos(page.request, jugador.correo, 2);
  await page.goto(reemplazado);
  await elegirContrasena(page, NUEVA);
  await expect(page.getByRole("main").getByRole("alert")).toContainText(ENLACE_INVALIDO);

  await vencerEnlace(codigoDelEnlace(vigente));
  await page.goto(vigente);
  await page.reload();
  await elegirContrasena(page, NUEVA);
  await expect(page.getByRole("main").getByRole("alert")).toContainText(ENLACE_INVALIDO);
  await page.getByRole("link", { name: "Pedir un enlace nuevo" }).click();
  await expect(page).toHaveURL("/recuperar-contrasena");

  await iniciar(page, jugador.correo, jugador.contrasena);
  await expect(page).toHaveURL("/inicio", { timeout: 20_000 });
});

test("7. al cambiarla se cierran todas sus sesiones y le llega un correo de aviso", async ({ page }) => {
  const jugador = await unJugador(page);
  expect((await page.request.get("/api/cuenta")).status()).toBe(200);
  await pedirEnlace(page, jugador.correo);
  const [enlace] = await enlacesRecibidos(page.request, jugador.correo);

  await page.goto(enlace);
  await elegirContrasena(page, NUEVA);
  await expect(page.getByRole("status")).toContainText("Cambiaste tu contraseña");

  expect((await page.request.get("/api/cuenta")).status()).toBe(401);
  const correos = await correosRecibidos(page.request, jugador.correo, 2);
  expect(correos.find((correo) => correo.asunto === "Tu contraseña de La Previa cambió")?.texto).toContain(AVISO_DE_CAMBIO);
});

test("8. limita los pedidos a 5 por hora por correo y avisa de los demasiados intentos", async ({ page }) => {
  const correo = `limite.${randomUUID()}@prueba.pe`;
  for (let pedido = 0; pedido < 5; pedido++) {
    expect((await page.request.post("/api/recuperaciones/pedido", { data: { correo } })).status()).toBe(200);
  }

  await page.goto("/recuperar-contrasena");
  await page.getByLabel("Correo").fill(correo);
  await page.getByRole("button", { name: "Enviar enlace" }).click();

  await expect(page.getByRole("main").getByRole("alert")).toContainText("demasiados intentos");
});

test("8. repetir el cambio con el mismo enlace, o desde dos pestañas a la vez, solo funciona una vez", async ({ page, context }) => {
  const jugador = await unJugador(page);
  await page.request.delete("/api/sesiones/actual");
  await pedirEnlace(page, jugador.correo);
  const [enlace] = await enlacesRecibidos(page.request, jugador.correo);
  const otra = await context.newPage();
  await Promise.all([page.goto(enlace), otra.goto(enlace)]);
  await page.getByLabel(/^Contraseña nueva/).fill("primera2026");
  await page.getByLabel(/^Confirma la contraseña/).fill("primera2026");
  await otra.getByLabel(/^Contraseña nueva/).fill("segunda2026");
  await otra.getByLabel(/^Confirma la contraseña/).fill("segunda2026");

  await Promise.all([
    page.getByRole("button", { name: "Cambiar contraseña" }).click(),
    otra.getByRole("button", { name: "Cambiar contraseña" }).click(),
  ]);

  const cambiadas = await Promise.all(
    [page, otra].map(async (pestana) => {
      const cambio = pestana.getByRole("main").getByText("Cambiaste tu contraseña");
      const rechazo = pestana.getByRole("main").getByRole("alert").filter({ hasText: ENLACE_INVALIDO });
      await expect(cambio.or(rechazo)).toBeVisible({ timeout: 15_000 });
      return cambio.isVisible();
    }),
  );
  expect(cambiadas.filter(Boolean)).toHaveLength(1);
});

test("9. si ya no usa ese correo, la pantalla le dice que se acerque a recepción con su documento", async ({ page }) => {
  await page.goto("/recuperar-contrasena");

  await expect(page.getByText(/Acércate a recepción con tu documento/)).toBeVisible();
  await expect(page.getByText(/te damos una contraseña temporal/)).toBeVisible();
});
