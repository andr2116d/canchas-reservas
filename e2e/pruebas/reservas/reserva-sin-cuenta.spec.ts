import { expect, test } from "@playwright/test";
import { type CanchasDelLocal, fechaDeLima, prepararElLocal } from "../../soporte/local-de-prueba";
import { correosRecibidos } from "../../soporte/recuperacion-de-prueba";
import { guardarRegla } from "../../soporte/reglas-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";

let canchas: CanchasDelLocal;

test.beforeAll(async ({ browser }) => {
  canchas = await prepararElLocal(browser);
  const administracion = await browser.newContext();
  try {
    await entrarComoAdministrador(await administracion.newPage());
    const guardado = await guardarRegla(administracion.request, "/api/cancelacion/regla", {
      rangos: [{ desdeHoras: "24", porcentaje: "100", ofreceCredito: true }, { desdeHoras: "0", porcentaje: "0", ofreceCredito: false }],
    });
    expect(guardado.ok(), await guardado.text()).toBe(true);
  } finally {
    await administracion.close();
  }
});

test("reserva varios turnos sin cuenta desde la ventana de ingreso, paga con boleta sin documento, reabre el enlace y cancela al medio original", async ({ page, browser }, informacion) => {
  const esCelular = informacion.project.name.includes("celular");
  // Días propios: comprobantes.spec.ts separa Disp Uno los días 25 y 26 a la misma hora.
  const fecha = fechaDeLima(esCelular ? 30 : 29);
  const correo = `invitado.${esCelular ? "cel" : "esc"}.${Date.now()}@example.test`;
  const canchaId = canchas["Disp Uno"];
  if (esCelular) await page.setViewportSize({ width: 320, height: 700 });

  await page.goto(`/iniciar-sesion?cancha=${canchaId}&fecha=${fecha}&desde=11%3A30&turnos=2`);
  await page.getByRole("link", { name: "Continuar sin crear cuenta" }).click();
  await expect(page).toHaveURL(/\/reservar\/sin-cuenta/);

  const desglose = page.getByRole("list", { name: "Detalle por turno" });
  await expect(desglose).toContainText("11:30–12:30");
  await expect(desglose).toContainText("12:30–13:30");
  expect(await page.locator("html").evaluate((raiz) => raiz.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);

  await page.getByLabel(/^Correo/).fill(correo);
  await expect(page.locator('input[name="altcha"]')).toHaveValue(/.+/, { timeout: 15_000 });
  await page.getByRole("button", { name: "Enviar código" }).click();

  const cartasCodigo = await correosRecibidos(page.request, correo, 1);
  const codigoDeSeis = /\d{6}/.exec(cartasCodigo[0].texto)?.[0] ?? "";
  expect(codigoDeSeis).toHaveLength(6);

  await page.getByLabel(/^Código de seis dígitos/).fill(codigoDeSeis);
  await page.getByRole("button", { name: "Verificar correo" }).click();

  await page.getByLabel(/^Nombres/).fill("Mateo");
  await page.getByLabel(/^Apellidos/).fill("Rojas Paredes");
  await page.getByLabel(/^Fecha de nacimiento/).fill("14/05/1993");
  await page.getByLabel(/^Celular/).fill("987654321");
  await page.getByRole("checkbox", { name: /Acepto los términos/ }).check();
  await page.getByRole("button", { name: "Separar y pasar al pago" }).click();

  await expect(page).toHaveURL(/\/reserva-invitada\/[A-Z0-9]{6}/, { timeout: 15_000 });
  const codigoReserva = page.url().split("/").pop() ?? "";

  const comprobante = page.getByRole("group", { name: "Comprobante" });
  await expect(comprobante.getByRole("radio", { name: /Boleta sin documento/ })).toBeChecked();
  await expect(page.getByRole("list", { name: "Detalle por turno" })).toContainText("12:30–13:30");
  expect(await page.locator("html").evaluate((raiz) => raiz.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);

  await page.getByRole("checkbox", { name: /Acepto la regla de cancelación/ }).check();
  await page.getByRole("button", { name: /Simular pago aprobado/ }).click();
  await expect(page.getByRole("heading", { name: "Reserva confirmada" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("list", { name: "Detalle por turno" })).toContainText("11:30–12:30");

  // Reabrir en un navegador limpio usando el enlace privado enviado al correo y verificar que limpia el fragmento #.
  const cartas = await correosRecibidos(page.request, correo, 2);
  const cartaEnlace = cartas.find((c) => c.asunto.includes("Enlace privado"));
  const enlace = /\/reserva-invitada\/[A-Z0-9]{6}#[A-Za-z0-9_-]{43}/.exec(cartaEnlace?.texto ?? "")?.[0] ?? "";
  expect(enlace).toContain(codigoReserva);

  const nuevo = await browser.newContext();
  try {
    const visita = await nuevo.newPage();
    await visita.goto(enlace);
    await expect(visita.getByRole("heading", { name: "Reserva confirmada" })).toBeVisible({ timeout: 15_000 });
    expect(new URL(visita.url()).hash).toBe("");

    // Cancelar como invitado: solo devolución al medio original (sin crédito ni recepción).
    await visita.getByRole("button", { name: "Cancelar reserva" }).click();
    await expect(visita.getByText("A los medios con que pagaste")).toBeVisible();
    await expect(visita.getByRole("radio")).toHaveCount(0);
    await visita.getByRole("button", { name: "Confirmar cancelación" }).click();
    await expect(visita.getByRole("heading", { name: "Reserva cancelada" })).toBeVisible({ timeout: 15_000 });
  } finally {
    await nuevo.close();
  }
});
