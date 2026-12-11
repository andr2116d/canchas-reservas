import { type Browser, expect, test } from "@playwright/test";
import { avisoFlotante } from "../../soporte/aviso-flotante";
import { cambiarEstadoDeReserva, registrarPagoEnLaBase } from "../../soporte/base-de-pruebas";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";
import { type CanchasDelLocal, fechaDeLima, prepararElLocal } from "../../soporte/local-de-prueba";
import { abrirLaHora, cancha } from "../../soporte/mapa-de-prueba";
import { separarPorApi } from "../../soporte/reserva-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";
import { guardarRegla } from "../../soporte/reglas-de-prueba";

// Devuelve todo hasta 24 h antes, con crédito; después, el adelanto no se devuelve.
const REGLA = { rangos: [{ desdeHoras: "24", porcentaje: "100", ofreceCredito: true }, { desdeHoras: "0", porcentaje: "0", ofreceCredito: false }] };

let canchas: CanchasDelLocal;
let fecha: string;

test.beforeAll(async ({ browser }, informacion) => {
  canchas = await prepararElLocal(browser);
  const administracion = await browser.newContext();
  await entrarComoAdministrador(await administracion.newPage());
  expect((await guardarRegla(administracion.request, "/api/cancelacion/regla", REGLA)).ok()).toBe(true);
  await administracion.close();
  fecha = fechaDeLima(informacion.project.name.includes("celular") ? 21 : 20);
});

async function unJugador(navegador: Browser) {
  const contexto = await navegador.newContext();
  await registrarPorApi(contexto.request);
  return { contexto, pagina: await contexto.newPage() };
}

test("una confirmada se cancela eligiendo crédito: queda la compensación pendiente y el turno libre", async ({ browser }) => {
  const { contexto, pagina } = await unJugador(browser);
  const codigo = await separarPorApi(contexto.request, { canchaId: canchas["Disp Uno"], fecha, desde: "10:30" });
  await registrarPagoEnLaBase(codigo, "adelanto", "30.00");
  await cambiarEstadoDeReserva(codigo, "confirmada");
  await pagina.goto(`/inicio/mis-reservas/${codigo}`);

  await pagina.getByRole("button", { name: "Cancelar reserva" }).click();
  const tarjeta = pagina.getByRole("dialog", { name: `Cancelar la reserva ${codigo}` });
  await expect(tarjeta).toContainText("Pagaste S/ 30.00");
  await expect(tarjeta).toContainText("se devuelve el 100 % del adelanto");
  await tarjeta.getByRole("radio", { name: /Todo como crédito/ }).check();
  await tarjeta.getByRole("button", { name: "Confirmar cancelación" }).click();

  await expect(avisoFlotante(pagina, "Reserva cancelada.")).toBeVisible();
  await expect(pagina.getByRole("heading", { name: "Reserva cancelada" })).toBeVisible();
  await expect(pagina.getByText("Crédito para otra reserva: S/ 30.00 · Pendiente: lo habilita recepción.")).toBeVisible();
  await expect(pagina.getByRole("button", { name: "Cancelar reserva" })).toHaveCount(0);
  await abrirLaHora(pagina, fecha, "10:30");
  await expect(cancha(pagina, "Disp Uno", "10:30")).toHaveAccessibleName("Disp Uno, libre");
  await contexto.close();
});

test("una pendiente sin pago se cancela sin devoluciones", async ({ browser }) => {
  const { contexto, pagina } = await unJugador(browser);
  const codigo = await separarPorApi(contexto.request, { canchaId: canchas["Disp Uno"], fecha, desde: "12:30" });
  await pagina.goto(`/inicio/mis-reservas/${codigo}`);

  await pagina.getByRole("button", { name: "Cancelar reserva" }).click();
  const tarjeta = pagina.getByRole("dialog", { name: `Cancelar la reserva ${codigo}` });
  await expect(tarjeta).toContainText("No pagaste nada");
  await tarjeta.getByRole("button", { name: "Confirmar cancelación" }).click();

  await expect(pagina.getByText("No había nada pagado: no hay nada que devolver.")).toBeVisible();
  await contexto.close();
});

test("lo pagado con tarjeta en línea vuelve solo a la tarjeta al cancelar, nunca en recepción", async ({ browser }) => {
  const { contexto, pagina } = await unJugador(browser);
  const codigo = await separarPorApi(contexto.request, { canchaId: canchas["Disp Uno"], fecha, desde: "14:30" });
  await pagina.goto(`/inicio/mis-reservas/${codigo}`);
  await pagina.getByRole("checkbox", { name: /Acepto la regla de cancelación de esta reserva/ }).check();
  await pagina.getByRole("button", { name: /Simular pago aprobado/ }).click();
  await expect(pagina.getByRole("heading", { name: "Reserva confirmada" })).toBeVisible();

  await pagina.getByRole("button", { name: "Cancelar reserva" }).click();
  const tarjeta = pagina.getByRole("dialog", { name: `Cancelar la reserva ${codigo}` });
  await expect(tarjeta.getByRole("radio", { name: /^A los medios con que pagaste/ })).toBeChecked();
  await expect(tarjeta).toContainText(/Tarjeta: S\/ [\d.]+, vuelve sola/);
  await expect(tarjeta.getByRole("radio", { name: /Todo en recepción/ })).toHaveCount(0);
  await tarjeta.getByRole("button", { name: "Confirmar cancelación" }).click();

  await expect(pagina.getByRole("heading", { name: "Reserva cancelada" })).toBeVisible();
  await expect(pagina.getByText(/^Vuelve a tu tarjeta o Yape: S\/ [\d.]+\./)).toBeVisible();
  await contexto.close();
});
