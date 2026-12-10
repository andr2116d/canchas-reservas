import { type Browser, expect, type Page, test } from "@playwright/test";
import { cambiarEstadoDeReserva, registrarPagoEnLaBase, vencerReserva } from "../../soporte/base-de-pruebas";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";
import { type CanchasDelLocal, fechaDeLima, prepararElLocal } from "../../soporte/local-de-prueba";
import { separarPorApi } from "../../soporte/reserva-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";
import { guardarRegla } from "../../soporte/reglas-de-prueba";

// Devuelve todo hasta 24 h antes; después, el adelanto no se devuelve.
const REGLA = { rangos: [{ desdeHoras: "24", porcentaje: "100", ofreceCredito: true }, { desdeHoras: "0", porcentaje: "0", ofreceCredito: false }] };

// Cada proyecto separa en sus propios días, para no chocar con los turnos del otro.
let canchas: CanchasDelLocal;
let cercano: string;
let lejano: string;

test.beforeAll(async ({ browser }, informacion) => {
  canchas = await prepararElLocal(browser);
  const administracion = await browser.newContext();
  await entrarComoAdministrador(await administracion.newPage());
  expect((await guardarRegla(administracion.request, "/api/cancelacion/regla", REGLA)).ok()).toBe(true);
  await administracion.close();
  const celular = informacion.project.name.includes("celular");
  cercano = fechaDeLima(celular ? 12 : 11);
  lejano = fechaDeLima(celular ? 14 : 13);
});

/** Un jugador nuevo con su sesión abierta. */
async function unJugador(navegador: Browser) {
  const contexto = await navegador.newContext();
  await registrarPorApi(contexto.request);
  return { contexto, pagina: await contexto.newPage() };
}

const tarjeta = (pagina: Page, seccion: string, codigo: string) =>
  pagina.getByRole("region", { name: seccion }).locator(`a[href="/inicio/mis-reservas/${codigo}"]`);

test("lista las próximas de la más cercana y lleva las vencidas al historial", async ({ browser }) => {
  const { contexto, pagina } = await unJugador(browser);
  const lejana = await separarPorApi(contexto.request, { canchaId: canchas["Disp Uno"], fecha: lejano, desde: "10:30" });
  const cercana = await separarPorApi(contexto.request, { canchaId: canchas["Disp Uno"], fecha: cercano, desde: "11:30" });

  await pagina.goto("/inicio/mis-reservas");

  const proximas = pagina.getByRole("region", { name: "Próximas" }).getByRole("link");
  await expect(proximas.nth(0)).toHaveAttribute("href", `/inicio/mis-reservas/${cercana}`);
  await expect(proximas.nth(1)).toHaveAttribute("href", `/inicio/mis-reservas/${lejana}`);
  await expect(tarjeta(pagina, "Próximas", cercana)).toContainText("Pendiente de pago");

  await vencerReserva(lejana);
  await pagina.reload();
  await expect(tarjeta(pagina, "Historial", lejana)).toContainText("Expirada");
  await contexto.close();
});

test("sin reservas lo dice y lleva a reservar", async ({ browser }) => {
  const { contexto, pagina } = await unJugador(browser);

  await pagina.goto("/inicio/mis-reservas");

  await expect(pagina.getByText("Aún no tienes reservas")).toBeVisible();
  await pagina.getByRole("link", { name: "Ver turnos libres" }).click();
  await expect(pagina).toHaveURL("/reservar");
  await contexto.close();
});

test("el detalle de una pendiente muestra el turno, lo que falta pagar y la cuenta regresiva", async ({ browser }) => {
  const { contexto, pagina } = await unJugador(browser);
  const codigo = await separarPorApi(contexto.request, { canchaId: canchas["Disp Uno"], fecha: cercano, desde: "19:30" });

  await pagina.goto("/inicio/mis-reservas");
  await tarjeta(pagina, "Próximas", codigo).click();

  await expect(pagina).toHaveURL(`/inicio/mis-reservas/${codigo}`);
  await expect(pagina.getByText(codigo, { exact: true })).toBeVisible();
  await expect(pagina.getByRole("region", { name: "Tu turno" })).toContainText("Disp Uno");
  const montos = pagina.getByRole("region", { name: "Lo que pagas" });
  await expect(montos).toContainText("Precio final, con IGVS/ 80.00");
  await expect(montos).toContainText("Falta pagarS/ 80.00");
  await expect(montos).toContainText("Este detalle no es un comprobante de pago.");
  await expect(pagina.getByRole("timer", { name: "Tiempo que queda" })).toBeVisible();
  await contexto.close();
});

test("una confirmada muestra cada pago, el saldo y su regla, y se actualiza sola", async ({ browser }) => {
  const { contexto, pagina } = await unJugador(browser);
  const codigo = await separarPorApi(contexto.request, { canchaId: canchas["Disp Uno"], fecha: cercano, desde: "20:30" });
  await pagina.goto(`/inicio/mis-reservas/${codigo}`);
  await expect(pagina.getByRole("heading", { name: "Turno separado" })).toBeVisible();

  await registrarPagoEnLaBase(codigo, "adelanto", "40.00");
  await cambiarEstadoDeReserva(codigo, "confirmada");

  await expect(pagina.getByRole("heading", { name: "Reserva confirmada" })).toBeVisible();
  const montos = pagina.getByRole("region", { name: "Lo que pagas" });
  await expect(montos).toContainText("Pagaste el adelanto en efectivo");
  await expect(montos).toContainText("Falta pagarS/ 40.00");
  await expect(pagina.getByRole("region", { name: "Si cancelas" })).toContainText("Hasta el");
  await expect(pagina.getByRole("timer")).toHaveCount(0);
  await contexto.close();
});

test("la reserva de otra persona no se puede ver", async ({ browser }) => {
  const duena = await unJugador(browser);
  const codigo = await separarPorApi(duena.contexto.request, { canchaId: canchas["Disp Uno"], fecha: cercano, desde: "21:30" });
  const otra = await unJugador(browser);

  await otra.pagina.goto(`/inicio/mis-reservas/${codigo}`);

  await expect(otra.pagina.getByRole("heading", { name: "Esta cancha no existe" })).toBeVisible();
  await duena.contexto.close();
  await otra.contexto.close();
});
