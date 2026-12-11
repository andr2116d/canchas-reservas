import { expect, type Page, test } from "@playwright/test";
import { escribirElDni, registrarPorApi, unJugadorNuevo } from "../../soporte/jugador-de-prueba";
import { fechaDeLima, prepararElLocal } from "../../soporte/local-de-prueba";
import { abrirLaHora, elegirCancha, tuTurno } from "../../soporte/mapa-de-prueba";
import { DOMINIO_DE_PRUEBA } from "../../soporte/personal-de-prueba";
import { vigilarLaPolitica } from "../../soporte/politica-de-seguridad";

// Solo se elige el turno, sin separarlo: la hora no choca con las reservas de otras pruebas.
const MANANA = fechaDeLima(1);
const HORA = "06:30";

test.beforeAll(async ({ browser }) => {
  await prepararElLocal(browser);
});

/** Elige un turno sin haber entrado y abre «Ingresar para reservar» o «Crear cuenta» de «Tu turno». */
async function abrirDesdeTuTurno(pagina: Page, enlace: "Ingresar para reservar" | "Crear cuenta") {
  await abrirLaHora(pagina, MANANA, HORA);
  await elegirCancha(pagina, "Disp Uno", HORA);
  await tuTurno(pagina).getByRole("link", { name: enlace, exact: true }).click();
}

test("«Ingresar para reservar» abre la ventana sobre la página y Escape vuelve al turno", async ({ page }) => {
  await abrirDesdeTuTurno(page, "Ingresar para reservar");

  const ventana = page.getByRole("dialog", { name: "Inicia sesión" });
  await expect(ventana).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "¿Cuándo juegan?" })).toBeAttached();
  await page.keyboard.press("Escape");
  await expect(ventana).toBeHidden();
  await expect(page).toHaveURL(/\/reservar\?/);
});

test("cambiar de ingreso a registro conserva el tamaño de la ventana y el turno", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await abrirDesdeTuTurno(page, "Ingresar para reservar");
  const ingreso = page.getByRole("dialog", { name: "Inicia sesión" });
  await expect(ingreso.getByRole("region", { name: "Tu turno te espera" })).toContainText("Disp Uno");
  const medidas = await ingreso.boundingBox();

  await ingreso.getByRole("link", { name: "Crea tu cuenta de jugador" }).click();

  const registro = page.getByRole("dialog", { name: "Crea tu cuenta de jugador" });
  await expect(registro.getByRole("region", { name: "Tu turno te espera" })).toContainText("Disp Uno");
  await expect.poll(() => registro.boundingBox()).toEqual(medidas);
  const continuar = registro.getByRole("button", { name: "Continuar" });
  await continuar.scrollIntoViewIfNeeded();
  await expect(continuar).toBeInViewport();
});

test("se entra desde la ventana, sigue a confirmar el turno y la página responde", async ({ page, browser }) => {
  const jugador = await registrarPorApi((await browser.newContext()).request);
  await abrirDesdeTuTurno(page, "Ingresar para reservar");

  const ventana = page.getByRole("dialog", { name: "Inicia sesión" });
  await ventana.getByLabel("Correo").fill(jugador.correo);
  await ventana.getByLabel("Contraseña", { exact: true }).fill(jugador.contrasena);
  await ventana.getByRole("button", { name: "Iniciar sesión" }).click();

  await expect(page).toHaveURL(/\/inicio\/reservar\/confirmar/, { timeout: 20_000 });
  // La ventana cerrada no deja la página inerte: se puede tocar sin recargar.
  await page.getByRole("banner").getByRole("link", { name: /La Previa/ }).first().click({ timeout: 5_000 });
  await expect(page).toHaveURL("/");
});

test("con una cuenta del personal la ventana de reservar no deja entrar", async ({ page }) => {
  await abrirDesdeTuTurno(page, "Ingresar para reservar");

  const ventana = page.getByRole("dialog", { name: "Inicia sesión" });
  await ventana.getByLabel("Correo").fill(`rosa.quispe@${DOMINIO_DE_PRUEBA}`);
  await ventana.getByLabel("Contraseña", { exact: true }).fill("cualquiera-2026");
  await ventana.getByRole("button", { name: "Iniciar sesión" }).click();

  await expect(ventana.getByRole("alert")).toContainText("Con una cuenta del personal no se reserva.");
  await expect(ventana).toBeVisible();
});

test("una contraseña equivocada se avisa sin mover la ventana ni la página de atrás", async ({ page, browser }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const jugador = await registrarPorApi((await browser.newContext()).request);
  await abrirDesdeTuTurno(page, "Ingresar para reservar");

  const ventana = page.getByRole("dialog", { name: "Inicia sesión" });
  await expect(ventana.getByRole("region", { name: "Tu turno te espera" })).toBeVisible();
  await ventana.getByLabel("Correo").fill(jugador.correo);
  await ventana.getByLabel("Contraseña", { exact: true }).fill("otra-clave-99");
  const ingresar = ventana.getByRole("button", { name: "Iniciar sesión" });
  await ingresar.scrollIntoViewIfNeeded();
  const tituloDeAtras = page.locator("h1").filter({ hasText: "¿Cuándo juegan?" });
  const posicion = await Promise.all([ventana.boundingBox(), ingresar.boundingBox(), tituloDeAtras.boundingBox()]);
  await ingresar.click();

  await expect(ventana.getByRole("alert")).toContainText("Correo o contraseña incorrectos");
  await expect(ventana).toBeVisible();
  expect(await Promise.all([ventana.boundingBox(), ingresar.boundingBox(), tituloDeAtras.boundingBox()])).toEqual(posicion);
});

test("«Crear cuenta» de «Tu turno» abre la ventana con la ficha, sin violar la política, y lleva a ingresar", async ({ page }) => {
  const jugador = unJugadorNuevo();
  const violaciones = vigilarLaPolitica(page);
  await abrirDesdeTuTurno(page, "Crear cuenta");

  const ventana = page.getByRole("dialog", { name: "Crea tu cuenta de jugador" });
  await escribirElDni(ventana, jugador.numeroDocumento);
  await ventana.getByLabel(/^Nombres/).fill(jugador.nombres);
  await ventana.getByLabel(/^Dorsal/).fill("10");

  await expect(ventana.getByTestId("ficha-nombres")).toHaveText(jugador.nombres);
  await expect(ventana.getByTestId("ficha-dorsal")).toHaveText("10");
  await ventana.getByRole("link", { name: "Inicia sesión" }).click();
  await expect(page.getByRole("dialog", { name: "Inicia sesión" })).toBeVisible();
  expect(violaciones).toEqual([]);
});

test("el formulario se centra dentro de la ventana de ingreso cuando hay altura suficiente", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 850 });
  await abrirDesdeTuTurno(page, "Ingresar para reservar");
  const ventana = page.getByRole("dialog", { name: "Inicia sesión" });
  await expect(ventana.getByRole("region", { name: "Tu turno te espera" })).toContainText("Disp Uno");
  // Con un turno elegido, lo último de la ventana es «Continuar sin crear cuenta».
  const [tarjeta, titulo, ultimo] = await Promise.all([
    ventana.boundingBox(),
    ventana.getByRole("heading", { name: "Inicia sesión" }).boundingBox(),
    ventana.getByRole("link", { name: "Continuar sin crear cuenta" }).boundingBox(),
  ]);

  expect(Math.abs(tarjeta!.y * 2 + tarjeta!.height - 850)).toBeLessThanOrEqual(1);
  const aireArriba = titulo!.y - tarjeta!.y;
  const aireAbajo = tarjeta!.y + tarjeta!.height - ultimo!.y - ultimo!.height;
  expect(Math.abs(aireArriba - aireAbajo)).toBeLessThanOrEqual(10);
});

for (const ancho of [320, 820]) {
  test(`en ${ancho} px el ingreso corto permite llegar al registro y volver al turno`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 525 });
    await abrirDesdeTuTurno(page, "Ingresar para reservar");
    const ventana = page.getByRole("dialog", { name: "Inicia sesión" });
    await expect(ventana.getByRole("heading", { name: "Inicia sesión" })).toBeInViewport();
    await expect.poll(() => ventana.evaluate((elemento) => elemento.scrollWidth)).toBeLessThanOrEqual(ancho);
    const nombre = ventana.getByText("Disp Uno", { exact: true });
    await expect.poll(() => nombre.evaluate((elemento) => {
      const rango = document.createRange();
      rango.selectNodeContents(elemento);
      return rango.getClientRects().length;
    })).toBe(1);
    await ventana.getByRole("link", { name: "Crea tu cuenta de jugador" }).click();
    const registro = page.getByRole("dialog", { name: "Crea tu cuenta de jugador" });
    await expect(registro).toBeVisible();
    await registro.getByRole("link", { name: "Inicia sesión" }).click();
    await expect(ventana.getByRole("region", { name: "Tu turno te espera" })).toContainText("Disp Uno");
    await page.keyboard.press("Escape");
    await expect(ventana).toBeHidden();
    await expect(registro).toBeHidden();
    await expect(page).toHaveURL(/\/reservar\?/);
    await expect(tuTurno(page).getByRole("link", { name: "Ingresar para reservar" })).toBeVisible();
  });
}

test("pasar varias veces entre ingreso y registro no recarga la página y conserva el turno", async ({ page }) => {
  // Precargar la ventana hacía que Next pidiera todo dos veces y, a veces, recargara la página.
  const precargas: string[] = [];
  page.on("request", (pedido) => {
    if (/\/(iniciar-sesion|registro)\b/.test(pedido.url()) && pedido.headers()["next-router-prefetch"]) precargas.push(pedido.url());
  });
  await abrirDesdeTuTurno(page, "Ingresar para reservar");
  const ingreso = page.getByRole("dialog", { name: "Inicia sesión" });
  const registro = page.getByRole("dialog", { name: "Crea tu cuenta de jugador" });
  await expect(ingreso).toBeVisible();
  // Una recarga completa borraría esta marca de la página.
  await page.evaluate(() => Object.assign(window, { sinRecargar: true }));

  for (let vuelta = 0; vuelta < 4; vuelta++) {
    await ingreso.getByRole("link", { name: "Crea tu cuenta de jugador" }).click();
    await expect(registro.getByRole("region", { name: "Tu turno te espera" })).toContainText("Disp Uno");
    await expect(page).toHaveURL(/\/registro\?cancha=/);
    await registro.getByRole("link", { name: "Inicia sesión" }).click();
    await expect(ingreso.getByRole("region", { name: "Tu turno te espera" })).toContainText("Disp Uno");
    await expect(page).toHaveURL(/\/iniciar-sesion\?cancha=/);
  }

  expect(await page.evaluate(() => "sinRecargar" in window)).toBe(true);
  expect(precargas).toEqual([]);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Inicia sesión" })).toBeVisible();
  await expect(ingreso).toHaveCount(0);
});

test("con la sesión abierta en otra pestaña, la ventana lleva a confirmar el turno elegido", async ({ page }) => {
  await abrirLaHora(page, MANANA, HORA);
  await elegirCancha(page, "Disp Uno", HORA);
  // Comparte las cookies de la página: como entrar desde otra pestaña antes de tocar el enlace.
  await registrarPorApi(page.context().request);

  await tuTurno(page).getByRole("link", { name: "Ingresar para reservar" }).click();

  await expect(page).toHaveURL(new RegExp(`/inicio/reservar/confirmar\\?cancha=\\d+&fecha=${MANANA}&desde=06%3A30`), { timeout: 20_000 });
});
