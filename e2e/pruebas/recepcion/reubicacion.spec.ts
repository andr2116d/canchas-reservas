import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { enLaBase, quitarTarifaDe } from "../../soporte/base-de-pruebas";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";
import { prepararElLocal } from "../../soporte/local-de-prueba";
import { altaPorRecepcion, limpiarReservaDeRecepcion, reservarPorRecepcion } from "../../soporte/recepcion-de-prueba";
import { entrarComoRecepcion } from "../../soporte/recepcionistas-de-prueba";
import { montosDelTurno } from "../../soporte/reserva-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";
import { bloquear, canchaDe, estadoEnElMapa, FECHA, filaDe, MOTIVO, otrasDeFutbol7, ponerEstado, prepararLasCanchas, quitarBloqueos, reubicacionesDe, ruta } from "../../soporte/reubicacion-de-prueba";
import { guardarRegla } from "../../soporte/reglas-de-prueba";

// Las pruebas comparten las mismas canchas y el mismo turno: una tras otra.
test.describe.configure({ mode: "serial" });

let recepcion: BrowserContext;
let administracion: BrowserContext;
let pagina: Page;
let canchas: Awaited<ReturnType<typeof prepararLasCanchas>>;
let recepcionistaId: number;
let creadas: string[];
let bloqueos: number[];
const opciones = (codigo: string, contexto = recepcion) => contexto.request.get(ruta(codigo));
const reubicar = (codigo: string, data: object, contexto = recepcion) => contexto.request.post(ruta(codigo), { data });
const nombresDe = async (codigo: string) => ((await (await opciones(codigo)).json()).canchas as { nombre: string }[]).map(({ nombre }) => nombre).filter((nombre) => nombre.startsWith("Reubicar"));
const fila = (vista: Page, codigo: string) => vista.getByRole("list", { name: "Turnos del día" }).getByRole("listitem").filter({ hasText: codigo });

/** Una reserva confirmada con el adelanto cobrado, en el turno de esa hora (de día S/ 30; de noche S/ 40). */
async function reservar({ canchaId, desde = "08:30", titularId }: { canchaId: number; desde?: string; titularId?: number }) {
  const titular = titularId ?? (await altaPorRecepcion(recepcion.request)).cliente.id;
  const { codigo } = await reservarPorRecepcion(recepcion.request, { canchaId, fecha: FECHA, desde }, titular, { monto: montosDelTurno(desde).adelanto, metodo: "EFECTIVO" });
  creadas.push(codigo);
  return codigo;
}

async function bloqueo(canchaId: number, desde: string, hasta: string) {
  bloqueos.push(await bloquear(canchaId, desde, hasta));
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(60_000);
  await prepararElLocal(browser);
  administracion = await browser.newContext();
  await entrarComoAdministrador(await administracion.newPage());
  const regla = await guardarRegla(administracion.request, "/api/cancelacion/regla", { rangos: [{ desdeHoras: "0", porcentaje: "100", ofreceCredito: false }] });
  expect(regla.status(), await regla.text()).toBe(200);
  canchas = await prepararLasCanchas(administracion.request);
  recepcion = await browser.newContext();
  recepcionistaId = (await entrarComoRecepcion(await recepcion.newPage())).id;
});

test.beforeEach(async () => { creadas = []; bloqueos = []; pagina = await recepcion.newPage(); });
test.afterEach(async () => {
  await pagina?.close();
  await quitarBloqueos(bloqueos);
  for (const codigo of creadas) await limpiarReservaDeRecepcion(codigo);
});
test.afterAll(async () => { await recepcion?.close(); await administracion?.close(); });

test("1. recepción reubica una reserva confirmada o pendiente de pago, con un motivo de 10 a 300 caracteres", async () => {
  const confirmada = await reservar({ canchaId: canchas.A });
  const pendiente = await reservar({ canchaId: canchas.D });
  await ponerEstado(pendiente, "pendiente_de_pago");
  const cuerpo = (data: object) => ({ canchaId: canchas.B, ...data });

  for (const motivo of [undefined, "Corto", "a".repeat(301)]) {
    const rechazo = await reubicar(confirmada, cuerpo({ motivo }));
    expect(rechazo.status()).toBe(400);
    expect((await rechazo.json()).errores.motivo).toBe("Escribe un motivo de 10 a 300 caracteres.");
  }
  expect((await reubicar(confirmada, cuerpo({ motivo: MOTIVO }))).status()).toBe(200);
  expect((await reubicar(pendiente, { canchaId: canchas.E, motivo: "a".repeat(300) })).status()).toBe(200);
  expect(await canchaDe(confirmada)).toBe(canchas.B);
  expect(await canchaDe(pendiente)).toBe(canchas.E);
  expect((await filaDe(pendiente)).estado).toBe("pendiente_de_pago");
});

test("1. el server rechaza las reservas en juego y las que no están pendientes de pago ni confirmadas", async () => {
  const codigo = await reservar({ canchaId: canchas.A });
  for (const estado of ["en_juego", "cancelada", "expirada", "ausente", "finalizada", "pendiente_de_validacion"]) {
    await ponerEstado(codigo, estado);
    const respuesta = await reubicar(codigo, { canchaId: canchas.B, motivo: MOTIVO });
    expect(respuesta.status()).toBe(409);
    expect((await respuesta.json()).message).toContain("Solo se reubica una reserva pendiente de pago o confirmada.");
  }
  expect(await canchaDe(codigo)).toBe(canchas.A);
});

test("2. solo se ofrecen canchas operativas del mismo tipo, libres todo el horario, sin bloqueos y con luz de noche", async () => {
  const codigo = await reservar({ canchaId: canchas.A, desde: "19:30" });
  await reservar({ canchaId: canchas.D, desde: "19:30" });
  await bloqueo(canchas.B, "20:00", "21:00");

  // De noche: sin la sin luz (C), sin la ocupada (D), sin la que tiene un bloqueo en parte (B), sin la apagada ni la de fútbol 7.
  expect(await nombresDe(codigo)).toEqual(["Reubicar E"]);
  const turnoDeDia = await reservar({ canchaId: canchas.A, desde: "08:30" });
  // De día la cancha sin luz sirve.
  expect(await nombresDe(turnoDeDia)).toEqual(expect.arrayContaining(["Reubicar B", "Reubicar C", "Reubicar D", "Reubicar E"]));
  expect(await nombresDe(turnoDeDia)).not.toContain("Reubicar Apagada");
  expect(await nombresDe(turnoDeDia)).not.toContain("Reubicar Siete");
  expect(await nombresDe(turnoDeDia)).not.toContain("Reubicar A");
});

test("3. si la cancha se ocupó antes de confirmar, la reserva queda como estaba y se dice por qué", async () => {
  const codigo = await reservar({ canchaId: canchas.A });
  expect(await nombresDe(codigo)).toContain("Reubicar B");
  await reservar({ canchaId: canchas.B });

  const respuesta = await reubicar(codigo, { canchaId: canchas.B, motivo: MOTIVO });

  expect(respuesta.status()).toBe(409);
  expect((await respuesta.json()).message).toBe("La Reubicar B ya se ocupó en ese horario. Elige otra cancha.");
  expect(await canchaDe(codigo)).toBe(canchas.A);
  expect(await reubicacionesDe(codigo)).toEqual([]);
});

test("4, 5 y 6. solo cambia la cancha: horario, precio y pagos se conservan, y la anterior queda libre", async () => {
  const codigo = await reservar({ canchaId: canchas.A });
  const antes = await filaDe(codigo);
  const cobrosAntes = await enLaBase(async (db) => (await db.query("SELECT p.concepto, p.monto::text, p.metodo FROM pago p JOIN reserva r ON r.id = p.reserva_id WHERE r.codigo = $1 ORDER BY p.id", [codigo])).rows);
  expect(await estadoEnElMapa(recepcion.request, "08:30", canchas.A)).toBe("OCUPADO");

  await pagina.goto(`/recepcion?fecha=${FECHA}`);
  await fila(pagina, codigo).getByRole("link", { name: "Reubicar" }).click();
  await expect(pagina).toHaveURL(`/recepcion/reservas/${codigo}/reubicacion`);
  await expect(pagina.getByText("No se cobra nada por el cambio", { exact: false })).toBeVisible();
  await pagina.getByRole("radio", { name: /Reubicar B/ }).check();
  await pagina.getByRole("textbox", { name: /Motivo/ }).fill(MOTIVO);
  await pagina.getByRole("button", { name: "Reubicar reserva" }).click();
  await expect(pagina.getByRole("heading", { name: "Reserva reubicada" })).toBeVisible();

  expect(await canchaDe(codigo)).toBe(canchas.B);
  expect(await filaDe(codigo)).toEqual(antes);
  expect(await enLaBase(async (db) => (await db.query("SELECT p.concepto, p.monto::text, p.metodo FROM pago p JOIN reserva r ON r.id = p.reserva_id WHERE r.codigo = $1 ORDER BY p.id", [codigo])).rows)).toEqual(cobrosAntes);
  expect(await estadoEnElMapa(recepcion.request, "08:30", canchas.A)).toBe("DISPONIBLE");
  expect(await estadoEnElMapa(recepcion.request, "08:30", canchas.B)).toBe("OCUPADO");
  await pagina.goto(`/recepcion?fecha=${FECHA}`);
  await expect(fila(pagina, codigo)).toContainText("Reubicar B");
});

test("6. si la cancha anterior estaba bloqueada, sigue bloqueada después de reubicar", async () => {
  const codigo = await reservar({ canchaId: canchas.A });
  await bloqueo(canchas.A, "08:30", "09:30");

  expect((await reubicar(codigo, { canchaId: canchas.B, motivo: MOTIVO })).status()).toBe(200);

  expect(await estadoEnElMapa(recepcion.request, "08:30", canchas.A)).toBe("MANTENIMIENTO");
});

test("7. sin cancha compatible la pantalla lo dice y ofrece cancelar por la falla del local", async () => {
  await guardarRegla(administracion.request, "/api/tarifas/FUTBOL_7", { precioDia: "60", precioNoche: "80", duracionDelTurno: "1", ofreceTurnoCorto: false });
  try {
    for (const id of await otrasDeFutbol7(canchas.Siete)) await bloqueo(id, "00:30", "23:30");
    const codigo = await reservar({ canchaId: canchas.Siete });
    expect((await (await opciones(codigo)).json()).canchas).toEqual([]);

    await pagina.goto(`/recepcion/reservas/${codigo}/reubicacion`);
    await expect(pagina.getByText("No hay una cancha del mismo tipo libre durante todo ese turno.")).toBeVisible();
    await expect(pagina.getByRole("button", { name: "Reubicar reserva" })).toHaveCount(0);
    await pagina.getByRole("link", { name: "Cancelar por falla del local" }).click();
    await expect(pagina).toHaveURL(`/recepcion/reservas/${codigo}/cancelacion?motivo=FALLA_DEL_LOCAL`);
    await expect(pagina.getByRole("heading", { name: "Cancelar reserva" })).toBeVisible();
  } finally {
    await quitarTarifaDe("futbol_7");
  }
});

test("8. el titular ve en su reserva la cancha nueva, la anterior y el motivo, y le llega un aviso", async ({ browser }) => {
  const jugador = await browser.newContext();
  try {
    const datos = await registrarPorApi(jugador.request);
    const busqueda = await recepcion.request.post("/api/recepcion/clientes/buscar", { data: { tipoDocumento: "DNI", numeroDocumento: datos.numeroDocumento } });
    const [{ id }] = (await busqueda.json()) as { id: number }[];
    const codigo = await reservar({ canchaId: canchas.A, titularId: id });
    expect((await reubicar(codigo, { canchaId: canchas.B, motivo: MOTIVO })).status()).toBe(200);

    const vista = await jugador.newPage();
    await vista.goto(`/inicio/mis-reservas/${codigo}`);
    const cambio = vista.getByRole("region", { name: "Cambiamos tu cancha" });
    await expect(cambio).toContainText("pasó de Reubicar A a Reubicar B");
    await expect(cambio).toContainText(`Motivo: ${MOTIVO}`);
    const avisos = (await (await jugador.request.get("/api/avisos")).json()) as { avisos: { tipo: string; referencia: string }[] };
    expect(avisos.avisos).toEqual(expect.arrayContaining([expect.objectContaining({ tipo: "RESERVA_REUBICADA", referencia: codigo })]));
  } finally {
    await jugador.close();
  }
});

test("9. cada reubicación entra al historial con la reserva, las canchas, el motivo, quién y cuándo", async () => {
  const codigo = await reservar({ canchaId: canchas.A });
  expect((await reubicar(codigo, { canchaId: canchas.B, motivo: MOTIVO })).status()).toBe(200);

  const respuesta = await administracion.request.get("/api/historial?categoria=RESERVAS&accion=REUBICACION");
  expect(respuesta.status()).toBe(200);
  const registros = (await respuesta.json()).registros as { sujeto: string; autor: { id: number | null }; ocurridoEn: string; detalle: { campo: string; antes: string | null; despues: string | null }[] }[];
  const registro = registros.find(({ sujeto }) => sujeto === `Reserva ${codigo}`)!;
  expect(registro.autor.id).toBe(recepcionistaId);
  expect(registro.ocurridoEn).toBeTruthy();
  expect(registro.detalle).toEqual(expect.arrayContaining([
    { campo: "Cancha", antes: "Reubicar A", despues: "Reubicar B" },
    { campo: "Motivo", antes: null, despues: MOTIVO },
  ]));
  expect(await reubicacionesDe(codigo)).toMatchObject([{ cancha_anterior: "Reubicar A", cancha_nueva: "Reubicar B", motivo: MOTIVO, reubicada_por_id: recepcionistaId }]);
});

test("5. dos reservas que pasan a la misma cancha libre a la vez dejan solo una", async () => {
  const primera = await reservar({ canchaId: canchas.A });
  const segunda = await reservar({ canchaId: canchas.D });

  const respuestas = await Promise.all([reubicar(primera, { canchaId: canchas.E, motivo: MOTIVO }), reubicar(segunda, { canchaId: canchas.E, motivo: MOTIVO })]);

  expect(respuestas.map((r) => r.status()).sort((a, b) => a - b)).toEqual([200, 409]);
  const enLaCancha = [await canchaDe(primera), await canchaDe(segunda)].filter((id) => id === canchas.E);
  expect(enLaCancha).toHaveLength(1);
});

test("10. administración reubica y la cancelación por falla del local ofrece «Reubicar en otra cancha»", async () => {
  const codigo = await reservar({ canchaId: canchas.A });
  const admin = await administracion.newPage();
  try {
    await admin.goto(`/administracion/reservas/${codigo}/cancelacion?motivo=FALLA_DEL_LOCAL`);
    const enlace = admin.getByRole("link", { name: "Reubicar en otra cancha" });
    await expect(enlace).toBeVisible();
    await enlace.click();
    await expect(admin).toHaveURL(`/administracion/reservas/${codigo}/reubicacion`);
    await admin.getByRole("radio", { name: /Reubicar B/ }).check();
    await admin.getByRole("textbox", { name: /Motivo/ }).fill(MOTIVO);
    await admin.getByRole("button", { name: "Reubicar reserva" }).click();
    await expect(admin.getByRole("heading", { name: "Reserva reubicada" })).toBeVisible();
    expect(await canchaDe(codigo)).toBe(canchas.B);
  } finally {
    await admin.close();
  }
});

test("seguridad. exige sesión del personal, rechaza al jugador, campos de más y códigos que no existen", async ({ browser }) => {
  const contexto = await browser.newContext();
  try {
    const codigo = await reservar({ canchaId: canchas.A });
    const dato = { canchaId: canchas.B, motivo: MOTIVO };
    expect((await opciones(codigo, contexto)).status()).toBe(401);
    expect((await reubicar(codigo, dato, contexto)).status()).toBe(401);
    await registrarPorApi(contexto.request);
    expect((await opciones(codigo, contexto)).status()).toBe(403);
    expect((await reubicar(codigo, dato, contexto)).status()).toBe(403);
    const extra = await reubicar(codigo, { ...dato, estado: "CANCELADA" });
    expect(extra.status()).toBe(400);
    expect(await extra.json()).toMatchObject({ statusCode: 400, message: expect.any(String), errores: { estado: expect.any(String) } });
    expect((await opciones("ZZZZZZ")).status()).toBe(404);
    expect((await reubicar("codigo-invalido", dato)).status()).toBe(404);
    expect(await canchaDe(codigo)).toBe(canchas.A);
  } finally {
    await contexto.close();
  }
});
