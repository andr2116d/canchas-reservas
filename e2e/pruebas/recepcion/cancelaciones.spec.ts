import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { avisoFlotante } from "../../soporte/aviso-flotante";
import { canchaDePrueba } from "../../soporte/check-in-de-prueba";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";
import { fechaDeLima, prepararElLocal } from "../../soporte/local-de-prueba";
import { abrirElDia, celda } from "../../soporte/mapa-de-prueba";
import { altaPorRecepcion, campo, datosDeCliente, reservarPorRecepcion } from "../../soporte/recepcion-de-prueba";
import { entrarComoRecepcion } from "../../soporte/recepcionistas-de-prueba";
import { separarPorApi } from "../../soporte/reserva-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";
import { guardarRegla } from "../../soporte/reglas-de-prueba";

let recepcion: BrowserContext;
let administracion: BrowserContext;
let pagina: Page;
let canchaId: number;
let fecha: string;
const cancha = "Cancelaciones Pruebas";
const FALLA = "Se rompió la malla del arco norte.";
// Hasta 24 h antes se devuelve todo, en dinero o crédito; después, el adelanto se retiene.
const REGLA = { rangos: [{ desdeHoras: "24", porcentaje: "100", ofreceCredito: true }, { desdeHoras: "0", porcentaje: "0", ofreceCredito: false }] };
const ADELANTO = { monto: "30.00", metodo: "EFECTIVO" as const };

const fila = (vista: Page, codigo: string) => vista.getByRole("list", { name: "Turnos del día" }).getByRole("listitem").filter({ hasText: codigo });
const tarjeta = (vista: Page, codigo: string) => vista.getByRole("article", { name: new RegExp(codigo) });

/** Una reserva confirmada en recepción, con el adelanto cobrado en efectivo. */
async function unaReserva(desde: string) {
  const titular = (await altaPorRecepcion(recepcion.request, datosDeCliente())).cliente.id;
  return (await reservarPorRecepcion(recepcion.request, { canchaId, fecha, desde }, titular, ADELANTO)).codigo as string;
}

async function quitarBloqueosDeLaCancha() {
  const { sinTerminar } = (await (await administracion.request.get("/api/bloqueos")).json()) as { sinTerminar: { id: number; canchaId: number }[] };
  for (const { id } of sinTerminar.filter((bloqueo) => bloqueo.canchaId === canchaId)) await administracion.request.delete(`/api/bloqueos/${id}`);
}

test.beforeAll(async ({ browser }, informacion) => {
  await prepararElLocal(browser);
  administracion = await browser.newContext();
  await entrarComoAdministrador(await administracion.newPage());
  canchaId = await canchaDePrueba(administracion.request, cancha);
  const regla = await guardarRegla(administracion.request, "/api/cancelacion/regla", REGLA);
  expect(regla.status(), await regla.text()).toBe(200);
  fecha = fechaDeLima(informacion.project.name.includes("celular") ? 13 : 12);
  recepcion = await browser.newContext();
  await entrarComoRecepcion(await recepcion.newPage());
});

test.beforeEach(async () => { pagina = await recepcion.newPage(); });
test.afterEach(async () => { await pagina?.close(); });
test.afterAll(async () => { await quitarBloqueosDeLaCancha(); await recepcion?.close(); await administracion?.close(); });

test("desde la agenda cancela a pedido del cliente, el turno queda libre y la devolución se entrega en partes", async () => {
  const codigo = await unaReserva("08:30");
  await pagina.goto(`/recepcion?fecha=${fecha}`);

  await fila(pagina, codigo).getByRole("link", { name: "Cancelar" }).click();
  const turno = pagina.getByRole("region", { name: `Reserva ${codigo}` });
  await expect(turno).toContainText(cancha);
  await expect(pagina.getByRole("radio", { name: /A pedido del cliente/ })).toBeChecked();
  await expect(pagina.getByText(/El cliente pagó S\/ 30\.00\. Con 24 h o más de anticipación/)).toBeVisible();
  await pagina.getByRole("radio", { name: /Todo en recepción/ }).check();
  await pagina.getByRole("button", { name: "Confirmar cancelación" }).click();

  await expect(avisoFlotante(pagina, "Reserva cancelada.")).toBeVisible();
  await expect(pagina).toHaveURL("/recepcion");
  await abrirElDia(pagina, fecha, "/recepcion/disponibilidad");
  await expect(celda(pagina, cancha, "08:30")).toHaveText("Libre");

  await pagina.goto("/recepcion/cancelaciones");
  await tarjeta(pagina, codigo).getByRole("button", { name: "Registrar devolución" }).click();
  const devolucion = pagina.getByRole("dialog", { name: `Devolución de la reserva ${codigo}` });
  await expect(campo(pagina, "Método")).toHaveValue("EFECTIVO");
  await campo(pagina, "Monto").fill("10");
  await devolucion.getByRole("button", { name: "Registrar devolución" }).click();
  await expect(avisoFlotante(pagina, "Devolución registrada.")).toBeVisible();
  await expect(tarjeta(pagina, codigo)).toContainText("Falta entregar S/ 20.00 de S/ 30.00");

  await tarjeta(pagina, codigo).getByRole("button", { name: "Registrar devolución" }).click();
  await devolucion.getByRole("button", { name: "Registrar devolución" }).click();
  await expect(tarjeta(pagina, codigo)).toHaveCount(0);
});

test("por una falla del local pide qué falló, devuelve el 100 % y habilita el crédito", async () => {
  const codigo = await unaReserva("09:30");
  await pagina.goto(`/recepcion/reservas/${codigo}/cancelacion`);

  await pagina.getByRole("radio", { name: /Falla del local/ }).check();
  await expect(pagina.getByText(/Por una falla del local se devuelve el 100 % de lo pagado/)).toBeVisible();
  await pagina.getByRole("radio", { name: /Todo como crédito/ }).check();
  await pagina.getByRole("button", { name: "Confirmar cancelación" }).click();
  await expect(pagina.getByText("Describe la falla del local en 10 a 300 caracteres.")).toBeVisible();
  await campo(pagina, "Qué falló").fill(FALLA);
  await pagina.getByRole("button", { name: "Confirmar cancelación" }).click();
  await expect(avisoFlotante(pagina, "Reserva cancelada.")).toBeVisible();

  await pagina.goto("/recepcion/cancelaciones");
  await expect(tarjeta(pagina, codigo)).toContainText("Falla del local");
  await tarjeta(pagina, codigo).getByRole("button", { name: "Habilitar crédito" }).click();
  const confirmacion = pagina.getByRole("dialog", { name: `Crédito de la reserva ${codigo}` });
  await expect(confirmacion).toContainText("S/ 30.00 de crédito para su próxima reserva. No vence.");
  await confirmacion.getByRole("button", { name: "Habilitar crédito" }).click();
  await expect(avisoFlotante(pagina, "Crédito habilitado.")).toBeVisible();
  await expect(tarjeta(pagina, codigo)).toHaveCount(0);
});

test("una reserva que cruza un bloqueo de emergencia se cancela por falla del local desde «Emergencias»", async () => {
  const codigo = await unaReserva("11:30");
  const bloqueo = await administracion.request.post("/api/bloqueos", {
    data: { canchaIds: [canchaId], tipo: "EMERGENCIA", desdeAhora: false, desdeFecha: fecha, desdeHora: "11:00", hastaFecha: fecha, hastaHora: "13:00", motivo: "Se inundó la cancha." },
  });
  expect(bloqueo.status(), await bloqueo.text()).toBe(201);
  await pagina.goto("/recepcion/cancelaciones");

  await pagina.getByRole("tab", { name: "Emergencias" }).click();
  await expect(tarjeta(pagina, codigo)).toContainText("Emergencia: Se inundó la cancha.");
  await tarjeta(pagina, codigo).getByRole("link", { name: "Cancelar por falla del local" }).click();
  await expect(pagina.getByRole("radio", { name: /Falla del local/ })).toBeChecked();
  await campo(pagina, "Qué falló").fill("La cancha se inundó por la lluvia.");
  await pagina.getByRole("radio", { name: /Todo en recepción/ }).check();
  await pagina.getByRole("button", { name: "Confirmar cancelación" }).click();

  // Vuelve a la pestaña de donde vino, ya sin la reserva; lo que falta devolver queda en «Por devolver».
  await expect(pagina).toHaveURL("/recepcion/cancelaciones");
  await expect(pagina.getByRole("tab", { name: "Emergencias" })).toHaveAttribute("aria-selected", "true");
  await expect(tarjeta(pagina, codigo)).toHaveCount(0);
  await pagina.getByRole("tab", { name: /^Por devolver/ }).click();
  await expect(tarjeta(pagina, codigo)).toContainText("Falta entregar S/ 30.00");
});

test("administración busca al cliente por documento y cancela su reserva sin pago, sin devoluciones", async ({ browser }) => {
  const jugador = await browser.newContext();
  const datos = await registrarPorApi(jugador.request);
  const codigo = await separarPorApi(jugador.request, { canchaId, fecha, desde: "13:30" });
  await jugador.close();
  const vista = await administracion.newPage();
  await vista.goto("/administracion/cancelaciones");

  await vista.getByRole("tab", { name: "Clientes" }).click();
  await campo(vista, "Número de documento").fill(datos.numeroDocumento);
  await vista.getByRole("button", { name: "Buscar" }).click();
  await vista.getByRole("link", { name: `Cancelar la reserva ${codigo}` }).click();
  await expect(vista.getByText("El cliente no pagó nada: la reserva se cancela sin cobros ni devoluciones.")).toBeVisible();
  await vista.getByRole("button", { name: "Confirmar cancelación" }).click();

  await expect(avisoFlotante(vista, "Reserva cancelada.")).toBeVisible();
  await expect(vista).toHaveURL("/administracion/cancelaciones");
  await vista.getByRole("tab", { name: /^Por devolver/ }).click();
  await expect(tarjeta(vista, codigo)).toHaveCount(0);
  await vista.close();
});

test("una reserva de dos horas dice al cancelar lo que pasa con cada hora", async () => {
  const titular = (await altaPorRecepcion(recepcion.request, datosDeCliente())).cliente.id;
  const respuesta = await recepcion.request.post("/api/recepcion/reservas", {
    data: { canchaId, fecha, desde: "14:30", turnos: 2, precio: "120.00", adelanto: "60.00", titularId: titular, cobro: { monto: "60.00", metodo: "EFECTIVO" } },
  });
  expect(respuesta.status(), await respuesta.text()).toBe(201);
  const { codigo } = (await respuesta.json()) as { codigo: string };
  await pagina.goto(`/recepcion/reservas/${codigo}/cancelacion`);

  await expect(pagina.getByText("El cliente pagó S/ 60.00. Cada hora sigue la regla según cuánto falta para su inicio:")).toBeVisible();
  const horas = pagina.getByRole("list", { name: "Lo que pasa con cada hora" }).getByRole("listitem");
  await expect(horas).toHaveCount(2);
  await expect(horas.first()).toContainText(/^14:30 · faltan \d+ h( \d+ min)?: se devuelve el 100 %, S\/ 30\.00$/);
  await expect(horas.last()).toContainText(/^15:30 · faltan \d+ h( \d+ min)?: se devuelve el 100 %, S\/ 30\.00$/);
  await pagina.getByRole("radio", { name: /Todo en recepción/ }).check();
  await pagina.getByRole("button", { name: "Confirmar cancelación" }).click();
  await expect(avisoFlotante(pagina, "Reserva cancelada.")).toBeVisible();
});
