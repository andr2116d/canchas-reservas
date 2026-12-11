import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { enLaBase } from "../../soporte/base-de-pruebas";
import { aplicarVentana, canchaDePrueba, VENTANA_AMPLIA } from "../../soporte/check-in-de-prueba";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";
import { fechaDeLima, prepararElLocal } from "../../soporte/local-de-prueba";
import { altaPorRecepcion, cobrosDeReserva, type EstadoParaCheckIn, limpiarReservaDeRecepcion, moverParaCheckIn, reservarPorRecepcion } from "../../soporte/recepcion-de-prueba";
import { rutaDeConfirmacion } from "../../soporte/reserva-de-prueba";
import { entrarComoRecepcion } from "../../soporte/recepcionistas-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";
import { guardarRegla } from "../../soporte/reglas-de-prueba";

let recepcion: BrowserContext;
let administracion: BrowserContext;
let pagina: Page;
let canchaId: number;
let recepcionistaId: number;
let creadas: string[];
const cancha = "Ausencia Pruebas";
const MOTIVO = "El cliente llegó y esperaba en la puerta.";
// Sin tolerancia después del inicio: un turno que ya empezó queda «Sin llegar» al momento.
const ventanaSinTolerancia = { minutosAntes: 120, minutosDespues: 0 };
const ajustes = () => administracion.request;
const rutaDeRecepcion = (codigo: string) => `/recepcion/reservas/${codigo}/ausencia`;
const rutaDeAdministracion = (codigo: string) => `/administracion/reservas/${codigo}/ausencia`;
const marcar = (codigo: string, contexto = recepcion) => contexto.request.post(`/api/reservas/${codigo}/ausencia`, { data: {} });
const corregir = (codigo: string, motivo = MOTIVO, contexto = administracion) => contexto.request.post(`/api/reservas/${codigo}/ausencia/correccion`, { data: { motivo } });
const checkIn = (codigo: string, data: object = { monto: "30.00", metodo: "EFECTIVO" }) => recepcion.request.post(`/api/recepcion/reservas/${codigo}/check-in`, { data });
const fila = (vista: Page, codigo: string) => vista.getByRole("list", { name: "Turnos del día" }).getByRole("listitem").filter({ hasText: codigo });

/** Hoy, `minutos` antes de ahora (sin pasar a ayer). */
function haceMinutos(minutos: number) {
  const medianoche = new Date(`${fechaDeLima()}T00:00:00-05:00`).getTime();
  return new Date(Math.max(Date.now() - minutos * 60_000, medianoche + 60_000));
}

/** Una reserva confirmada con S/ 30 de adelanto, movida a hoy: empezó hace 20 minutos o empieza en 30. */
async function prepararReserva({ titularId, llego = false, desde = "08:30", estado = "confirmada" }: { titularId?: number; llego?: boolean; desde?: string; estado?: EstadoParaCheckIn } = {}) {
  const titular = titularId ?? (await altaPorRecepcion(recepcion.request)).cliente.id;
  const { codigo } = await reservarPorRecepcion(recepcion.request, { canchaId, fecha: fechaDeLima(8), desde }, titular, { monto: "30.00", metodo: "EFECTIVO" });
  creadas.push(codigo);
  await moverParaCheckIn(codigo, llego ? new Date(Date.now() + 30 * 60_000) : haceMinutos(20), estado);
  return codigo;
}

const estadoEnLaBase = (codigo: string) => enLaBase(async (db) => (await db.query<{ estado: string }>("SELECT estado::text FROM reserva WHERE codigo = $1", [codigo])).rows[0].estado);
const ausenciasDe = (codigo: string) => enLaBase(async (db) => (await db.query("SELECT a.* FROM ausencia_de_reserva a JOIN reserva r ON r.id = a.reserva_id WHERE r.codigo = $1 ORDER BY a.id", [codigo])).rows);

async function historial(accion: string) {
  const respuesta = await ajustes().get(`/api/historial?categoria=RESERVAS&accion=${accion}&soloImportantes=true`);
  expect(respuesta.status(), await respuesta.text()).toBe(200);
  return (await respuesta.json()).registros as { sujeto: string; importante: boolean; autor: { id: number | null }; detalle: { campo: string; despues: string | null }[] }[];
}

test.beforeAll(async ({ browser }) => {
  await prepararElLocal(browser);
  administracion = await browser.newContext();
  await entrarComoAdministrador(await administracion.newPage());
  canchaId = await canchaDePrueba(ajustes(), cancha);
  const regla = await guardarRegla(ajustes(), "/api/cancelacion/regla", { rangos: [{ desdeHoras: "0", porcentaje: "100", ofreceCredito: false }] });
  expect(regla.status(), await regla.text()).toBe(200);
  await aplicarVentana(ajustes(), ventanaSinTolerancia);
  recepcion = await browser.newContext();
  recepcionistaId = (await entrarComoRecepcion(await recepcion.newPage())).id;
});

test.beforeEach(async () => { creadas = []; pagina = await recepcion.newPage(); });
test.afterEach(async () => { await pagina?.close(); for (const codigo of creadas) await limpiarReservaDeRecepcion(codigo); });
test.afterAll(async () => { await aplicarVentana(ajustes(), VENTANA_AMPLIA); await recepcion?.close(); await administracion?.close(); });

test("1. solo marca reservas confirmadas y el server rechaza cada otro estado con su motivo", async () => {
  const codigo = await prepararReserva();
  for (const estado of ["pendiente_de_pago", "pendiente_de_validacion", "cancelada", "expirada", "en_juego", "finalizada"] as const) {
    await moverParaCheckIn(codigo, haceMinutos(20), estado);
    const respuesta = await marcar(codigo);
    expect(respuesta.status()).toBe(409);
    expect((await respuesta.json()).message).toContain("Solo se puede marcar como ausente una reserva confirmada.");
  }
  await pagina.goto("/recepcion");
  await expect(fila(pagina, codigo)).toContainText("Finalizada");
  await expect(fila(pagina, codigo).getByRole("link", { name: "Marcar ausente" })).toHaveCount(0);
});

test("2. antes de que termine la tolerancia no aparece el botón y el server dice desde qué hora", async () => {
  const codigo = await prepararReserva({ llego: true });
  await pagina.goto("/recepcion");
  await expect(fila(pagina, codigo)).toBeVisible();
  await expect(fila(pagina, codigo).getByRole("link", { name: "Marcar ausente" })).toHaveCount(0);
  const respuesta = await marcar(codigo);
  expect(respuesta.status()).toBe(409);
  expect((await respuesta.json()).message).toMatch(/Se puede marcar como ausente desde las \d\d:\d\d/);
});

test("3. pasada la tolerancia la agenda muestra «Sin llegar», sin marcarla sola", async () => {
  const codigo = await prepararReserva();
  await pagina.goto("/recepcion");
  await expect(fila(pagina, codigo).getByText("Sin llegar")).toBeVisible();
  await expect(fila(pagina, codigo).getByRole("link", { name: "Marcar ausente" })).toHaveAttribute("href", rutaDeRecepcion(codigo));
  expect(await estadoEnLaBase(codigo)).toBe("confirmada");
});

test("4. check-in y ausencia a la vez dejan solo el primero y el otro ve el estado", async () => {
  const codigo = await prepararReserva();
  expect((await marcar(codigo)).status()).toBe(200);
  expect((await corregir(codigo)).status()).toBe(200);
  const [entrada, ausencia] = await Promise.all([checkIn(codigo), marcar(codigo)]);
  const estado = await estadoEnLaBase(codigo);
  const [gano, perdio, mensaje] = estado === "en_juego" ? [entrada, ausencia, "La reserva está en juego"] : [ausencia, entrada, "La reserva está ausente"];
  expect(["en_juego", "ausente"]).toContain(estado);
  expect(gano.status()).toBe(200);
  expect(perdio.status()).toBe(409);
  expect((await perdio.json()).message).toContain(mensaje);
});

test("5 y 6. al marcarla desde la agenda pasa a Ausente, retiene lo pagado y no cobra el saldo", async () => {
  const codigo = await prepararReserva();
  await pagina.goto("/recepcion");
  await fila(pagina, codigo).getByRole("link", { name: "Marcar ausente" }).click();
  await expect(pagina).toHaveURL(rutaDeRecepcion(codigo));
  await expect(pagina.getByRole("region", { name: `Reserva ${codigo}` }).getByText("S/ 30.00", { exact: true }).first()).toBeVisible();
  await expect(pagina.getByText(/Se retiene el adelanto pagado y el saldo pendiente no se cobra/)).toBeVisible();
  await pagina.getByRole("button", { name: "Marcar ausente" }).click();
  await expect(pagina.getByRole("heading", { name: "Ausencia registrada" })).toBeVisible();
  expect(await estadoEnLaBase(codigo)).toBe("ausente");
  expect(await cobrosDeReserva(codigo)).toMatchObject([{ concepto: "adelanto", monto: "30.00" }]);
  await pagina.goto("/recepcion");
  await expect(fila(pagina, codigo)).toContainText("Ausente");
});

test("8. la página de cancelaciones y la confirmación avisan antes de pagar que en ausencia se retiene el adelanto y se devuelve el excedente", async ({ browser }) => {
  await pagina.goto("/legal/cancelaciones");
  await expect(pagina.getByText(/Si no te presentas dentro de la tolerancia de llegada, se retiene el adelanto que guardó tu reserva y se devuelve lo que hayas pagado por encima/)).toBeVisible();
  const jugador = await browser.newContext();
  try {
    await registrarPorApi(jugador.request);
    const vista = await jugador.newPage();
    await vista.goto(rutaDeConfirmacion({ canchaId, fecha: fechaDeLima(9), desde: "10:30" }));
    await expect(vista.getByText(/Si no te presentas, se retiene el adelanto y se devuelve lo pagado por encima\./)).toBeVisible();
  } finally {
    await jugador.close();
  }
});

test("9. una reserva ausente no admite check-in", async () => {
  const codigo = await prepararReserva();
  expect((await marcar(codigo)).status()).toBe(200);
  const respuesta = await checkIn(codigo);
  expect(respuesta.status()).toBe(409);
  expect((await respuesta.json()).message).toContain("La reserva está ausente");
});

test("10 y 11. el jugador ve la ausencia en su reserva y le llega el aviso con el Libro de Reclamaciones", async ({ browser }) => {
  const jugador = await browser.newContext();
  try {
    const datos = await registrarPorApi(jugador.request);
    const busqueda = await recepcion.request.post("/api/recepcion/clientes/buscar", { data: { tipoDocumento: "DNI", numeroDocumento: datos.numeroDocumento } });
    const [{ id }] = (await busqueda.json()) as { id: number }[];
    const codigo = await prepararReserva({ titularId: id });
    expect((await marcar(codigo)).status()).toBe(200);
    const vista = await jugador.newPage();
    await vista.goto(`/inicio/mis-reservas/${codigo}`);
    await expect(vista.getByRole("heading", { name: "Marcamos tu reserva como ausente" })).toBeVisible();
    await expect(vista.getByText(/No te presentaste a este turno: .*no se cobra nada más/)).toBeVisible();
    await expect(vista.getByRole("main").getByRole("link", { name: /Libro de Reclamaciones/ })).toHaveAttribute("href", "/libro-de-reclamaciones");
    const avisos = (await (await jugador.request.get("/api/avisos")).json()) as { avisos: { tipo: string; referencia: string }[] };
    expect(avisos.avisos).toEqual(expect.arrayContaining([expect.objectContaining({ tipo: "RESERVA_AUSENTE", referencia: codigo })]));
  } finally {
    await jugador.close();
  }
});

test("12. solo administración corrige, con un motivo de 10 a 300 caracteres", async () => {
  const codigo = await prepararReserva();
  expect((await marcar(codigo)).status()).toBe(200);
  expect((await corregir(codigo, MOTIVO, recepcion)).status()).toBe(403);
  await pagina.goto(rutaDeRecepcion(codigo));
  await expect(pagina.getByText(/Marcada como ausente a las/)).toBeVisible();
  await expect(pagina.getByRole("button", { name: "Corregir ausencia" })).toHaveCount(0);
  const admin = await administracion.newPage();
  try {
    await admin.goto("/administracion/agenda");
    await fila(admin, codigo).getByRole("link", { name: "Corregir ausencia" }).click();
    await expect(admin).toHaveURL(rutaDeAdministracion(codigo));
    const motivo = admin.getByRole("textbox", { name: /Motivo de la corrección/ });
    await motivo.fill("Corto");
    await admin.getByRole("button", { name: "Corregir ausencia" }).click();
    await expect(admin.getByText("Escribe un motivo de 10 a 300 caracteres.")).toBeVisible();
    await motivo.fill(MOTIVO);
    await admin.getByRole("button", { name: "Corregir ausencia" }).click();
    await expect(admin.getByRole("heading", { name: "Ausencia corregida" })).toBeVisible();
  } finally {
    await admin.close();
  }
  expect(await ausenciasDe(codigo)).toMatchObject([{ motivo_de_correccion: MOTIVO }]);
});

test("13. tras la corrección vuelve a Confirmada y recepción hace el check-in aunque pasó la tolerancia", async () => {
  const codigo = await prepararReserva();
  expect((await marcar(codigo)).status()).toBe(200);
  await pagina.goto("/recepcion");
  await expect(fila(pagina, codigo).getByRole("link", { name: "Hacer check-in" })).toHaveCount(0);
  expect((await corregir(codigo)).status()).toBe(200);
  expect(await estadoEnLaBase(codigo)).toBe("confirmada");
  await pagina.goto("/recepcion");
  await fila(pagina, codigo).getByRole("link", { name: "Hacer check-in" }).click();
  await pagina.getByLabel(/^Método de pago/).selectOption("EFECTIVO");
  await pagina.getByRole("button", { name: "Cobrar y hacer check-in" }).click();
  await expect(pagina.getByRole("heading", { name: "Check-in registrado" })).toBeVisible();
});

test("14. la ausencia y la corrección quedan en el historial como importantes, con autor y motivo", async () => {
  const codigo = await prepararReserva();
  expect((await marcar(codigo)).status()).toBe(200);
  expect((await corregir(codigo)).status()).toBe(200);
  const sujeto = `Reserva ${codigo}`;
  expect(await historial("AUSENCIA")).toEqual(expect.arrayContaining([expect.objectContaining({ sujeto, importante: true, autor: expect.objectContaining({ id: recepcionistaId }) })]));
  const [correccion] = (await historial("CORRECCION_DE_AUSENCIA")).filter((registro) => registro.sujeto === sujeto);
  expect(correccion.detalle).toEqual(expect.arrayContaining([expect.objectContaining({ campo: "Motivo", despues: MOTIVO })]));
});

test("15. si pagó más que el adelanto en el local, al marcar ausencia aparece en Por devolver y se registra la devolución", async () => {
  const titular = (await altaPorRecepcion(recepcion.request)).cliente.id;
  const { codigo } = await reservarPorRecepcion(
    recepcion.request,
    { canchaId, fecha: fechaDeLima(8), desde: "09:30" },
    titular,
    { monto: "60.00", metodo: "EFECTIVO" },
  );
  creadas.push(codigo);
  await moverParaCheckIn(codigo, haceMinutos(20), "confirmada");

  await pagina.goto(rutaDeRecepcion(codigo));
  await expect(pagina.getByText(/Se retiene el adelanto \(S\/ 30\.00\), se devuelve lo pagado por encima \(S\/ 30\.00\)/)).toBeVisible();
  await pagina.getByRole("button", { name: "Marcar ausente" }).click();
  await expect(pagina.getByRole("heading", { name: "Ausencia registrada" })).toBeVisible();

  await pagina.goto("/recepcion/cancelaciones");
  const tarjeta = pagina.locator("article").filter({ hasText: codigo });
  await expect(tarjeta).toContainText("Excedente por ausencia");
  await expect(tarjeta).toContainText("Falta entregar S/ 30.00 de S/ 30.00");
  await tarjeta.getByRole("button", { name: "Registrar devolución" }).click();
  await pagina.getByRole("dialog").getByRole("button", { name: "Registrar devolución" }).click();
  await expect(pagina.locator("article").filter({ hasText: codigo })).toHaveCount(0);
});

test("seguridad. exige sesión, rechaza al jugador y campos que el server no declara", async ({ browser }) => {
  const contexto = await browser.newContext();
  try {
    const codigo = await prepararReserva();
    expect((await marcar(codigo, contexto)).status()).toBe(401);
    await registrarPorApi(contexto.request);
    expect((await marcar(codigo, contexto)).status()).toBe(403);
    expect((await corregir(codigo, MOTIVO, contexto)).status()).toBe(403);
    expect((await marcar(codigo)).status()).toBe(200);
    const invalido = await administracion.request.post(`/api/reservas/${codigo}/ausencia/correccion`, { data: { motivo: MOTIVO, estado: "confirmada" } });
    expect(invalido.status()).toBe(400);
    expect(await invalido.json()).toMatchObject({ statusCode: 400, message: expect.any(String), errores: { estado: expect.any(String) } });
  } finally {
    await contexto.close();
  }
});
