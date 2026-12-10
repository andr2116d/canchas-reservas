import { type Browser, type Page, expect, test } from "@playwright/test";
import { avisoFlotante } from "../../soporte/aviso-flotante";
import { randomBytes } from "node:crypto";
import { registrarPorApi, unJugadorNuevo } from "../../soporte/jugador-de-prueba";
import { type CanchasDelLocal, fechaDeLima, prepararElLocal } from "../../soporte/local-de-prueba";
import { separarPorApi } from "../../soporte/reserva-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";
import { guardarRegla } from "../../soporte/reglas-de-prueba";

// Contra el sandbox de Culqi, con las llaves de prueba de server/.env y sin cobrar dinero:
// E2E_CULQI=1 npx playwright test --project culqi
test.skip(!process.env.E2E_CULQI, "Solo contra el sandbox de Culqi (E2E_CULQI=1 y --project culqi).");
// En serie: un solo local preparado y un pedido a Culqi a la vez.
test.describe.configure({ mode: "serial" });

// Tarjetas y Yape de prueba que publica Culqi en su documentación.
const APROBADA = { numero: "4111111111111111", vence: "0930", cvv: "123" };
const SIN_FONDOS = { numero: "4000040000000008", vence: "0330", cvv: "295" };
// Las de verificación del banco (3DS): sin desafío, con desafío (código 1234) y fallida.
const VERIFICADA_SIN_DESAFIO = { numero: "4456530000001005", vence: "0730", cvv: "111" };
const VERIFICADA_CON_DESAFIO = { numero: "4456530000001096", vence: "0730", cvv: "111" };
const NO_VERIFICADA = { numero: "4456530000001013", vence: "0730", cvv: "111" };
const YAPE = { celular: "900000001", codigo: "123456" };
const REGLA = { rangos: [{ desdeHoras: "24", porcentaje: "100", ofreceCredito: true }, { desdeHoras: "0", porcentaje: "0", ofreceCredito: false }] };

let canchas: CanchasDelLocal;
const fecha = fechaDeLima(24);

test.beforeAll(async ({ browser }) => {
  // Preparar el local y la regla toma más que el plazo por defecto de un hook.
  test.setTimeout(120_000);
  canchas = await prepararElLocal(browser);
  const administracion = await browser.newContext();
  await entrarComoAdministrador(await administracion.newPage());
  expect((await guardarRegla(administracion.request, "/api/cancelacion/regla", REGLA)).ok()).toBe(true);
  // La verificación del banco puede tardar: el turno se retiene 15 minutos.
  expect((await guardarRegla(administracion.request, "/api/plazo-de-pago", { minutos: "15" })).ok()).toBe(true);
  await administracion.close();
});

/** Una reserva por pagar de un jugador nuevo; anota cada violación de la CSP de la página. */
async function unaReservaPorPagar(navegador: Browser, desde: string) {
  const contexto = await navegador.newContext();
  // Culqi acepta correos de hasta 50 caracteres.
  await registrarPorApi(contexto.request, { ...unJugadorNuevo(), correo: `j.${randomBytes(6).toString("hex")}@prueba.pe` });
  const codigo = await separarPorApi(contexto.request, { canchaId: canchas["Disp Uno"], fecha, desde });
  const pagina = await contexto.newPage();
  const violaciones: string[] = [];
  pagina.on("console", (mensaje) => {
    if (/Content Security Policy/i.test(mensaje.text())) violaciones.push(mensaje.text());
  });
  await pagina.goto(`/inicio/mis-reservas/${codigo}`);
  await expect(pagina.getByLabel(/^Número de la tarjeta/)).toBeVisible();
  await pagina.getByRole("checkbox", { name: /Acepto la regla de cancelación de esta reserva/ }).check();
  return { contexto, pagina, violaciones };
}

async function escribirTarjeta(pagina: Page, tarjeta: typeof APROBADA) {
  await pagina.getByLabel(/^Número de la tarjeta/).fill(tarjeta.numero);
  await pagina.getByLabel(/^Vence/).fill(tarjeta.vence);
  await pagina.getByLabel(/^CVV/).fill(tarjeta.cvv);
}

const pagarTodo = (pagina: Page) => pagina.getByRole("button", { name: /^Pagar S\/ / }).click();

async function pagarConTarjeta(pagina: Page, tarjeta: typeof APROBADA) {
  await escribirTarjeta(pagina, tarjeta);
  await pagarTodo(pagina);
}

test("pagar el adelanto con una tarjeta aprobada confirma la reserva", async ({ browser }) => {
  const { contexto, pagina, violaciones } = await unaReservaPorPagar(browser, "08:30");
  await expect(pagina.getByText("Modo de prueba: no se cobra dinero.")).toHaveCount(0);

  await pagarConTarjeta(pagina, APROBADA);

  await expect(avisoFlotante(pagina, "Pago recibido: tu reserva está confirmada.")).toBeVisible({ timeout: 30_000 });
  await expect(pagina.getByRole("heading", { name: "Reserva confirmada" })).toBeVisible();
  expect(violaciones).toEqual([]);
  await contexto.close();
});

test("una tarjeta sin fondos da el motivo del banco y no cobra", async ({ browser }) => {
  const { contexto, pagina } = await unaReservaPorPagar(browser, "10:30");

  await pagarConTarjeta(pagina, SIN_FONDOS);

  await expect(pagina.getByText(/no tiene fondos suficientes/)).toBeVisible({ timeout: 30_000 });
  await expect(pagina.getByRole("heading", { name: "Turno separado" })).toBeVisible();
  await contexto.close();
});

test("el total con un solo botón: una parte con Yape y el resto con tarjeta", async ({ browser }) => {
  const { contexto, pagina, violaciones } = await unaReservaPorPagar(browser, "12:30");
  await pagina.getByText(/^Total · /).click();
  await pagina.getByRole("checkbox", { name: "Yape" }).check({ force: true });
  await pagina.getByLabel("Con Yape").fill("10");
  await pagina.getByLabel(/^Celular de tu Yape/).fill(YAPE.celular);
  await pagina.getByLabel(/^Código de aprobación/).fill(YAPE.codigo);

  await pagarConTarjeta(pagina, APROBADA);

  await expect(avisoFlotante(pagina, "Pago recibido: tu reserva está confirmada.")).toBeVisible({ timeout: 60_000 });
  await expect(pagina.getByRole("region", { name: "Lo que pagas" })).toContainText("con Yape");
  expect(violaciones).toEqual([]);
  await contexto.close();
});

test("tarjeta y QR: cobra la tarjeta y muestra el QR de Culqi, servido por nuestro server, para escanear", async ({ browser }) => {
  const { contexto, pagina, violaciones } = await unaReservaPorPagar(browser, "20:30");
  await pagina.getByText(/^Total · /).click();
  await pagina.getByRole("checkbox", { name: "QR" }).check({ force: true });
  await pagina.getByLabel("Con tarjeta").fill("10");

  await pagarConTarjeta(pagina, APROBADA);

  await expect(pagina.getByRole("heading", { name: /^Escanea y paga S\/ / })).toBeVisible({ timeout: 60_000 });
  const qr = pagina.getByRole("img", { name: /^QR para pagar/ });
  await expect.poll(() => qr.evaluate((imagen: HTMLImageElement) => imagen.naturalWidth)).toBeGreaterThan(0);
  // En el sandbox nadie puede pagar el QR: sigue esperando, también al volver a abrir la reserva.
  await pagina.reload();
  await expect(pagina.getByRole("heading", { name: /^Escanea y paga S\/ / })).toBeVisible();
  expect(violaciones).toEqual([]);
  await contexto.close();
});

test.describe("con la verificación del banco", () => {
  test.describe.configure({ timeout: 120_000 });

  test("sin desafío, el cobro se completa solo", async ({ browser }) => {
    const { contexto, pagina, violaciones } = await unaReservaPorPagar(browser, "14:30");

    await pagarConTarjeta(pagina, VERIFICADA_SIN_DESAFIO);

    await expect(avisoFlotante(pagina, "Pago recibido: tu reserva está confirmada.")).toBeVisible({ timeout: 90_000 });
    expect(violaciones.filter((violacion) => !violacion.includes("writer.cardinalcommerce.com"))).toEqual([]);
    await contexto.close();
  });

  test("con desafío, quien paga escribe el código de su banco y el cobro se completa", async ({ browser }) => {
    const { contexto, pagina } = await unaReservaPorPagar(browser, "16:30");

    await pagarConTarjeta(pagina, VERIFICADA_CON_DESAFIO);
    await expect(pagina.getByText("Tu banco pide confirmar la compra: sigue los pasos en su ventana.")).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => pagina.frames().some((marco) => marco.url().includes("/creq")), { timeout: 60_000 }).toBe(true);
    const banco = pagina.frames().find((marco) => marco.url().includes("/creq"))!;
    await banco.getByPlaceholder("Enter Code Here").fill("1234");
    await banco.getByRole("button", { name: /submit/i }).click();

    await expect(avisoFlotante(pagina, "Pago recibido: tu reserva está confirmada.")).toBeVisible({ timeout: 60_000 });
    await contexto.close();
  });

  test("si el banco no verifica la tarjeta, no se cobra y se puede volver a pagar", async ({ browser }) => {
    const { contexto, pagina } = await unaReservaPorPagar(browser, "18:30");

    await pagarConTarjeta(pagina, NO_VERIFICADA);

    await expect(pagina.getByText(/No se cobró nada/)).toBeVisible({ timeout: 90_000 });
    await expect(pagina.getByRole("heading", { name: "Turno separado" })).toBeVisible();
    await pagarConTarjeta(pagina, APROBADA);
    await expect(avisoFlotante(pagina, "Pago recibido: tu reserva está confirmada.")).toBeVisible({ timeout: 30_000 });
    await contexto.close();
  });
});
