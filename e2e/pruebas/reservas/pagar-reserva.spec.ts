import { type Browser, type Page, expect, test } from "@playwright/test";
import { avisoFlotante } from "../../soporte/aviso-flotante";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";
import { type CanchasDelLocal, fechaDeLima, prepararElLocal } from "../../soporte/local-de-prueba";
import { separarPorApi } from "../../soporte/reserva-de-prueba";
import { entrarComoAdministrador, iniciarSesion } from "../../soporte/sesiones-de-prueba";
import { guardarRegla } from "../../soporte/reglas-de-prueba";

// La misma regla que deja la prueba de cancelar: todo hasta 24 h antes; después, nada.
const REGLA = { rangos: [{ desdeHoras: "24", porcentaje: "100", ofreceCredito: true }, { desdeHoras: "0", porcentaje: "0", ofreceCredito: false }] };

let canchas: CanchasDelLocal;
let fecha: string;

test.beforeAll(async ({ browser }, informacion) => {
  canchas = await prepararElLocal(browser);
  const administracion = await browser.newContext();
  await entrarComoAdministrador(await administracion.newPage());
  expect((await guardarRegla(administracion.request, "/api/cancelacion/regla", REGLA)).ok()).toBe(true);
  await administracion.close();
  fecha = fechaDeLima(informacion.project.name.includes("celular") ? 23 : 22);
});

async function unaReservaPorPagar(navegador: Browser, desde: string) {
  const contexto = await navegador.newContext();
  const pagina = await contexto.newPage();
  await abrirReservaPorPagar(pagina, desde);
  return { contexto, pagina };
}

async function abrirReservaPorPagar(pagina: Page, desde: string) {
  await registrarPorApi(pagina.request);
  const codigo = await separarPorApi(pagina.request, { canchaId: canchas["Disp Uno"], fecha, desde });
  await pagina.goto(`/inicio/mis-reservas/${codigo}`);
  await expect(pagina.getByText("Modo de prueba: no se cobra dinero.")).toBeVisible();
  return codigo;
}

const aceptar = (pagina: Page) => pagina.getByRole("checkbox", { name: /Acepto la regla de cancelación de esta reserva/ }).check();
const aprobar = (pagina: Page) => pagina.getByRole("button", { name: /Simular pago aprobado/ }).click();

test("si la sesión se cierra antes de pagar, vuelve a entrar, encuentra su reserva en Mis reservas y la paga", async ({ browser }) => {
  const contexto = await browser.newContext();
  const pagina = await contexto.newPage();
  const jugador = await registrarPorApi(pagina.request);
  const codigo = await separarPorApi(pagina.request, { canchaId: canchas["Disp Uno"], fecha, desde: "19:30" });
  // La sesión vence por inactividad: el navegador se queda sin ella, con sus preferencias de cookies.
  const preferencias = (await contexto.cookies()).filter(({ name }) => name === "preferencia_de_cookies");
  await contexto.clearCookies();
  await contexto.addCookies(preferencias);

  await pagina.goto(`/inicio/mis-reservas/${codigo}`);
  await expect(pagina).toHaveURL(/\/iniciar-sesion/);
  await iniciarSesion(pagina, jugador.correo, jugador.contrasena);
  await expect(pagina).not.toHaveURL(/\/iniciar-sesion/);
  await pagina.goto("/inicio/mis-reservas");
  await pagina.getByRole("region", { name: "Próximas" }).locator(`a[href="/inicio/mis-reservas/${codigo}"]`).click();
  await aceptar(pagina);
  await aprobar(pagina);

  await expect(avisoFlotante(pagina, "Pago recibido: tu reserva está confirmada.")).toBeVisible();
  await expect(pagina.getByRole("heading", { name: "Reserva confirmada" })).toBeVisible();
  await contexto.close();
});

test("pagar el adelanto con tarjeta confirma la reserva", async ({ browser }) => {
  const { contexto, pagina } = await unaReservaPorPagar(browser, "10:30");
  await expect(pagina.getByRole("radio", { name: /Adelanto/ })).toBeChecked();
  await expect(pagina.getByText("Si cancelas después de pagar")).toBeVisible();
  for (const documento of ["Términos y condiciones", "Cancelaciones y devoluciones", "Privacidad", "Libro de Reclamaciones"])
    await expect(pagina.getByRole("main").getByRole("link", { name: documento, exact: true }).last()).toHaveAttribute("target", "_blank");
  await aceptar(pagina);

  await aprobar(pagina);

  await expect(avisoFlotante(pagina, "Pago recibido: tu reserva está confirmada.")).toBeVisible();
  await expect(pagina.getByRole("heading", { name: "Reserva confirmada" })).toBeVisible();
  await expect(pagina.getByText(/Pagaste el adelanto con tarjeta/)).toBeVisible();
  await contexto.close();
});

test("el total se paga en partes con un solo botón, con Yape y con tarjeta", async ({ browser }) => {
  const { contexto, pagina } = await unaReservaPorPagar(browser, "12:30");
  await pagina.getByRole("radio", { name: /^Total · / }).check({ force: true });
  await pagina.getByRole("checkbox", { name: "Yape" }).check({ force: true });
  await pagina.getByLabel("Con Yape").fill("10");
  await aceptar(pagina);

  // Un solo botón cobra las dos partes: primero Yape y después la tarjeta.
  await aprobar(pagina);

  await expect(avisoFlotante(pagina, "Pago recibido: tu reserva está confirmada.")).toBeVisible();
  const montos = pagina.getByRole("region", { name: "Lo que pagas" });
  await expect(montos).toContainText("con Yape");
  await expect(montos).toContainText("Falta pagarPagada");
  await contexto.close();
});

test("un QR sin saldo o por debajo del mínimo bloquea todos los cobros hasta corregir el reparto", async ({ page: pagina }) => {
  const codigo = await abrirReservaPorPagar(pagina, "11:30");
  await pagina.getByRole("checkbox", { name: "Yape" }).check({ force: true });
  await pagina.getByRole("checkbox", { name: "QR" }).check({ force: true });
  await pagina.getByLabel("Con Yape").fill("15");
  const tarjeta = pagina.getByLabel("Con tarjeta");
  const qr = pagina.getByLabel("Con QR");
  const boton = pagina.getByRole("button", { name: /Simular pago aprobado/ });
  await aceptar(pagina);
  await tarjeta.fill("16");
  await expect(tarjeta).not.toHaveValue("16");
  await tarjeta.fill("15");

  await expect(qr).toHaveValue("0.00");
  await expect(qr).toHaveAccessibleDescription(/Los otros medios ya cubren todo/);
  await expect(boton).toBeDisabled();
  await tarjeta.fill("9.01");
  await expect(qr).toHaveValue("5.99");
  await expect(qr).toHaveAccessibleDescription(/Con QR se paga desde S\/ 6.00/);
  await expect(boton).toBeDisabled();
  const consulta = await pagina.request.get(`/api/reservas/${codigo}/pago`);
  expect(await consulta.json()).toMatchObject({ cobrosAprobados: 0, qrEnCurso: null });

  await tarjeta.fill("9");
  await expect(qr).toHaveValue("6.00");
  await expect(boton).toBeEnabled();
  await aprobar(pagina);

  await expect(pagina.getByRole("heading", { name: "Escanea y paga S/ 6.00" })).toBeVisible();
  await expect(pagina.getByRole("heading", { name: "Reserva confirmada" })).toBeVisible({ timeout: 15_000 });
});

test("un pago rechazado muestra el motivo y se puede volver a intentar", async ({ browser }) => {
  const { contexto, pagina } = await unaReservaPorPagar(browser, "14:30");

  await pagina.getByRole("button", { name: "Simular pago rechazado" }).click();
  await expect(pagina.getByText("Acepta la regla de cancelación de esta reserva.")).toBeVisible();
  await aceptar(pagina);
  await pagina.getByRole("button", { name: "Simular pago rechazado" }).click();
  await expect(pagina.getByText("Pago de prueba rechazado. No se cobró nada.")).toBeVisible();
  await expect(pagina.getByRole("heading", { name: "Turno separado" })).toBeVisible();
  await aprobar(pagina);

  await expect(pagina.getByRole("heading", { name: "Reserva confirmada" })).toBeVisible();
  await contexto.close();
});

test("con QR se muestra el QR al final y, al pagarse, la reserva queda confirmada", async ({ browser }) => {
  const { contexto, pagina } = await unaReservaPorPagar(browser, "16:30");
  await pagina.getByRole("checkbox", { name: /Tarjeta/ }).uncheck({ force: true });
  await pagina.getByRole("checkbox", { name: "QR" }).check({ force: true });
  await expect(pagina.getByRole("note")).toContainText("Lo pagado con QR no se devuelve al QR");
  await aceptar(pagina);

  await aprobar(pagina);

  await expect(pagina.getByRole("heading", { name: /^Escanea y paga S\/ / })).toBeVisible();
  await expect(pagina.getByRole("img", { name: /^QR para pagar/ })).toBeVisible();
  // En demostración el QR se da por pagado la primera vez que la pantalla pregunta.
  await expect(pagina.getByRole("heading", { name: "Reserva confirmada" })).toBeVisible({ timeout: 15_000 });
  await expect(pagina.getByText(/Pagaste el adelanto con QR/)).toBeVisible();
  await contexto.close();
});
