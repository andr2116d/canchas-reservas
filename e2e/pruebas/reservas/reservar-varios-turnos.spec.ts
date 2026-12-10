import { type BrowserContext, expect, test } from "@playwright/test";
import { datosDeReserva, guardarReserva } from "../../soporte/base-de-pruebas";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";
import { type CanchasDelLocal, fechaDeLima, prepararElLocal } from "../../soporte/local-de-prueba";
import { abrirLaHora, elegirCancha, horaDeInicio, tuTurno } from "../../soporte/mapa-de-prueba";
import { guardarRegla, tieneVersiones } from "../../soporte/reglas-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";

test.describe.configure({ mode: "serial" });

const REGLA = { rangos: [{ desdeHoras: "24", porcentaje: "100", ofreceCredito: true }, { desdeHoras: "0", porcentaje: "0", ofreceCredito: false }] };

let canchas: CanchasDelLocal;
let fecha: string;
let administracion: BrowserContext;

const admin = () => administracion.request;
const guardarComoAdmin = async (ruta: string, datos: object) =>
  expect((await (tieneVersiones(ruta) ? guardarRegla(admin(), ruta, datos) : admin().put(ruta, { data: datos }))).ok()).toBe(true);

test.beforeAll(async ({ browser }, informacion) => {
  canchas = await prepararElLocal(browser);
  // Días propios (15 escritorio, 16 celular) para no chocar con otras pruebas de reservas.
  fecha = fechaDeLima(informacion.project.name.includes("celular") ? 16 : 15);
  administracion = await browser.newContext();
  await entrarComoAdministrador(await administracion.newPage());
  await guardarComoAdmin("/api/cancelacion/regla", REGLA);
  await guardarComoAdmin("/api/tope-de-turnos", { turnos: "4" });
});

test.afterAll(() => administracion.close());

test("elige dos turnos seguidos desde Horario, ve el desglose y separa la reserva completa", async ({ page }) => {
  await registrarPorApi(page.request);

  await page.goto(`/reservar?fecha=${fecha}&tipo=FUTBOL_5`);
  const duracion = page.getByRole("group", { name: "Turnos seguidos" });
  await expect(duracion).toBeVisible({ timeout: 15_000 });
  await duracion.getByRole("button", { name: /^2 turnos/ }).click();

  // 17:30–18:30 cruza a la noche (S/ 70.00) + 18:30–19:30 de noche (S/ 80.00) = S/ 150.00.
  const bloque = horaDeInicio(page, "17:30");
  await expect(bloque).toHaveAccessibleName(/17:30 a 19:30 · S\/ 150\.00/);
  const sinDesbordeEnHorario = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(sinDesbordeEnHorario).toBe(true);
  await bloque.click();

  await expect(tuTurno(page)).toContainText("17:30–19:30");
  await expect(tuTurno(page)).toContainText("2 turnos seguidos");
  await expect(tuTurno(page)).toContainText("S/ 150.00");
  await elegirCancha(page, "Disp Uno", "17:30");
  await tuTurno(page).getByRole("link", { name: "Reservar Disp Uno · 17:30–19:30" }).click();

  await expect(page).toHaveURL(`/inicio/reservar/confirmar?cancha=${canchas["Disp Uno"]}&fecha=${fecha}&desde=17%3A30&turnos=2`);
  const ficha = page.getByRole("region", { name: "Tu turno" });
  await expect(ficha).toContainText("17:30–19:30");
  await expect(ficha).toContainText("2 turnos seguidos");
  const detalle = ficha.getByRole("list", { name: "Detalle por turno" });
  await expect(detalle).toContainText("17:30–18:30");
  await expect(detalle).toContainText("S/ 70.00");
  await expect(detalle).toContainText("18:30–19:30");
  await expect(detalle).toContainText("S/ 80.00");
  await expect(page.getByRole("region", { name: "Si cancelas" })).toContainText(/cada turno sigue esta regla según cuánto falte para su propio inicio/i);
  const sinDesbordeAlConfirmar = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(sinDesbordeAlConfirmar).toBe(true);

  await page.getByRole("button", { name: "Separar Disp Uno · 17:30–19:30" }).click();
  await expect(page).toHaveURL(/\/inicio\/mis-reservas\/[A-Z0-9]{6}$/, { timeout: 15_000 });
  const codigo = page.url().slice(-6);
  await expect(page.getByRole("region", { name: "Lo que pagas" })).toContainText("S/ 150.00");
  expect((await datosDeReserva(codigo)).precio).toBe("150.00");
});

test("sin sesión, alarga la duración en Elige la cancha y conserva los dos turnos al ingresar", async ({ page, browser }) => {
  const previo = await browser.newContext();
  const jugador = await registrarPorApi(previo.request);
  await previo.close();

  await abrirLaHora(page, fecha, "09:30");
  await page.getByRole("group", { name: "Turnos seguidos" }).getByRole("button", { name: /^2 turnos/ }).click();
  await elegirCancha(page, "Disp Uno", "09:30");
  await expect(tuTurno(page)).toContainText("09:30–11:30");
  await tuTurno(page).getByRole("link", { name: "Ingresar para reservar" }).click();

  const ventana = page.getByRole("dialog", { name: "Inicia sesión" });
  const espera = ventana.getByRole("region", { name: "Tu turno te espera" });
  await expect(espera).toContainText("09:30–11:30");
  await expect(espera).toContainText("2 turnos seguidos");
  await expect(espera).toContainText("S/ 120.00");

  await ventana.getByLabel("Correo").fill(jugador.correo);
  await ventana.getByLabel("Contraseña", { exact: true }).fill(jugador.contrasena);
  await ventana.getByRole("button", { name: "Iniciar sesión" }).click();

  await expect(page).toHaveURL(`/inicio/reservar/confirmar?cancha=${canchas["Disp Uno"]}&fecha=${fecha}&desde=09%3A30&turnos=2`, { timeout: 20_000 });
  await expect(page.getByRole("region", { name: "Tu turno" })).toContainText("2 turnos seguidos");
});

test("si la segunda hora se ocupa mientras revisa, sugiere la otra cancha libre para todo el bloque", async ({ page }) => {
  await registrarPorApi(page.request);

  await page.goto(`/inicio/reservar/confirmar?cancha=${canchas["Disp Uno"]}&fecha=${fecha}&desde=11:30&turnos=2`);
  await expect(page.getByRole("button", { name: "Separar Disp Uno · 11:30–13:30" })).toBeVisible({ timeout: 15_000 });

  await guardarReserva(canchas["Disp Uno"], fecha, "12:30", "confirmada");

  const alerta = page.getByRole("alert").filter({ hasText: "12:30" });
  await expect(alerta).toBeVisible({ timeout: 10_000 });
  await page.getByRole("link", { name: "Probar en Disp Dos" }).click();

  await expect(page).toHaveURL(`/inicio/reservar/confirmar?cancha=${canchas["Disp Dos"]}&fecha=${fecha}&desde=11%3A30&turnos=2`);
  await page.getByRole("button", { name: "Separar Disp Dos · 11:30–13:30" }).click();
  await expect(page).toHaveURL(/\/inicio\/mis-reservas\/[A-Z0-9]{6}$/, { timeout: 15_000 });
});

test("ignora valores inválidos de turnos en la dirección y la API respeta el tope", async ({ page }) => {
  await registrarPorApi(page.request);

  await page.goto(`/reservar?fecha=${fecha}&tipo=FUTBOL_5&turnos=99`);
  await expect(page.getByRole("group", { name: "Hora de inicio" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("group", { name: "Turnos seguidos" }).getByRole("button", { name: /^1 turno/ })).toHaveAttribute("aria-pressed", "true");

  await page.goto(`/inicio/reservar/confirmar?cancha=${canchas["Disp Uno"]}&fecha=${fecha}&desde=14:30&turnos=abc`);
  await expect(page.getByRole("button", { name: "Separar Disp Uno · 14:30–15:30" })).toBeVisible({ timeout: 15_000 });

  const sobreTope = await page.request.get(`/api/reservas/resumen?canchaId=${canchas["Disp Uno"]}&fecha=${fecha}&desde=14:30&turnos=5`);
  expect(sobreTope.status()).toBe(400);
});
