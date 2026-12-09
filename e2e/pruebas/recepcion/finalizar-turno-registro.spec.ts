import { expect, test } from "@playwright/test";
import { enLaBase } from "../../soporte/base-de-pruebas";
import { api, confirmarEnPantalla, fechaEnLima, fila, guardada, MINUTO, ruta, usarLocalDeFinalizacion } from "../../soporte/finalizacion-de-prueba";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";
import { fechaDeLima } from "../../soporte/local-de-prueba";
import { limpiarReservaDeRecepcion } from "../../soporte/recepcion-de-prueba";
import { entrarComoRecepcion } from "../../soporte/recepcionistas-de-prueba";
import { iniciarSesion } from "../../soporte/sesiones-de-prueba";

// Al finalizar: la hora real, dos cierres a la vez, el historial, el titular y los turnos sin cerrar.
const { l, cerrar, prepararTurno } = usarLocalDeFinalizacion();

test("usa la hora de la confirmación y valida la hora real indicada después del fin", async () => {
  const temprano = await prepararTurno();
  const ahora = Date.now();
  expect((await cerrar(temprano.codigo, { finReal: new Date(ahora).toISOString() })).status()).toBe(400);
  expect((await cerrar(temprano.codigo)).status()).toBe(201);
  const automatico = await guardada(temprano.codigo);
  expect(automatico.fin_real).toEqual(automatico.finalizada_en);
  expect(+automatico.fin_real!).toBeGreaterThanOrEqual(ahora);
  await limpiarReservaDeRecepcion(temprano.codigo);

  const medianoche = Date.parse(`${fechaDeLima()}T00:00:00-05:00`);
  const { codigo, checkIn } = await prepararTurno({ fin: medianoche - MINUTO });
  expect((await cerrar(codigo, { finReal: new Date(checkIn - 1).toISOString() })).status()).toBe(400);
  expect((await cerrar(codigo, { finReal: new Date(Date.now() + MINUTO).toISOString() })).status()).toBe(400);
  const pagina = await l.recepcion.newPage();
  try {
    await pagina.goto(ruta(codigo));
    await pagina.getByLabel("Indicar otra hora real de término").check();
    await pagina.getByLabel("Fecha real de término", { exact: true }).fill(fechaDeLima());
    await pagina.getByRole("spinbutton", { name: "Horas de Hora real de término" }).click();
    await pagina.keyboard.type("0000");
    await confirmarEnPantalla(pagina);
    expect((await guardada(codigo)).fin_real).toEqual(new Date(medianoche));
  } finally {
    await pagina.close();
  }
});

test("revisar sin confirmar no pone ninguna hora real", async () => {
  const { codigo } = await prepararTurno({ fin: Date.now() - MINUTO });
  const pagina = await l.recepcion.newPage();
  try {
    await pagina.goto(ruta(codigo));
    await expect(pagina.getByRole("heading", { name: `Revisión de la reserva ${codigo}` })).toBeVisible();
  } finally {
    await pagina.close();
  }
  expect(await guardada(codigo)).toMatchObject({ estado: "en_juego", fin_real: null, finalizada_en: null });
});

test("dos sesiones a la vez dejan un solo cierre y el check-in no la reabre", async ({ browser }) => {
  const otra = await browser.newContext();
  try {
    const segunda = await entrarComoRecepcion(await otra.newPage());
    const { codigo } = await prepararTurno();
    const respuestas = await Promise.all([cerrar(codigo), otra.request.post(api(codigo), { data: {} })]);
    expect(respuestas.map((r) => r.status()).sort()).toEqual([201, 409]);
    expect((await respuestas.find((r) => r.status() === 409)!.json()).message).toContain("ya se finalizó");
    const resultado = await guardada(codigo);
    expect(resultado.finalizada_por_id).toBe(respuestas[0].status() === 201 ? l.autor.id : segunda.id);
    expect((await l.recepcion.request.post(`/api/recepcion/reservas/${codigo}/check-in`, { data: {} })).status()).toBe(409);
    expect(await guardada(codigo)).toEqual(resultado);
    const registros = await enLaBase((db) => db.query(
      "SELECT id FROM historial_de_cambios WHERE accion = 'FINALIZACION' AND sujeto = $1", [`Reserva ${codigo}`],
    ));
    expect(registros.rowCount).toBe(1);
  } finally {
    await otra.close();
  }
});

test("el historial muestra fecha, hora y autor de la finalización", async () => {
  const { codigo } = await prepararTurno();
  expect((await cerrar(codigo)).status()).toBe(201);
  const resultado = await guardada(codigo);
  const consulta = await l.administracion.request.get("/api/historial?categoria=RESERVAS&accion=FINALIZACION");
  expect(consulta.status()).toBe(200);
  expect((await consulta.json()).registros).toEqual([
    expect.objectContaining({
      accion: "FINALIZACION", sujeto: `Reserva ${codigo}`, ocurridoEn: resultado.finalizada_en!.toISOString(),
      autor: expect.objectContaining({ nombre: expect.stringContaining(l.autor.apellidos) }),
    }),
  ]);
  const pagina = await l.administracion.newPage();
  try {
    await pagina.goto("/administracion/historial?categoria=RESERVAS&accion=FINALIZACION");
    const registro = pagina.getByRole("listitem").filter({ hasText: `Reserva ${codigo}` });
    await expect(registro).toContainText(l.autor.apellidos);
    await expect(registro.locator("time")).toHaveAttribute("datetime", resultado.finalizada_en!.toISOString());
  } finally {
    await pagina.close();
  }
});

test("el titular ve la reserva finalizada en su historial y abre su detalle", async ({ browser, page }) => {
  const registro = await browser.newContext();
  const jugador = await registrarPorApi(registro.request);
  await registro.close();

  const busqueda = await l.recepcion.request.post("/api/recepcion/clientes/buscar", {
    data: { tipoDocumento: "DNI", numeroDocumento: jugador.numeroDocumento },
  });
  expect(busqueda.status(), await busqueda.text()).toBe(200);
  const [titular] = await busqueda.json();
  const { codigo, inicio } = await prepararTurno({ titularId: titular.id });

  const agenda = await l.recepcion.newPage();
  try {
    await agenda.goto(`/recepcion?fecha=${fechaEnLima(inicio)}`);
    await fila(agenda, codigo).getByRole("link", { name: "Finalizar turno" }).click();
    await confirmarEnPantalla(agenda);

    await iniciarSesion(page, jugador.correo, jugador.contrasena);
    await expect(page).toHaveURL("/inicio");
    await page.getByRole("contentinfo").getByRole("link", { name: "Mis reservas" }).click();
    const tarjeta = page.getByRole("region", { name: "Historial" })
      .locator(`a[href="/inicio/mis-reservas/${codigo}"]`);
    await expect(tarjeta).toContainText("Finalizada");
    await tarjeta.click();
    await expect(page).toHaveURL(`/inicio/mis-reservas/${codigo}`);
    await expect(page.getByRole("heading", { name: "Reserva finalizada" })).toBeVisible();
    await expect(page.getByText(codigo, { exact: true })).toBeVisible();
  } finally {
    await agenda.close();
  }
});

test("la agenda marca el turno pendiente de cierre, actualiza el tiempo y lo quita al cerrar", async () => {
  const { codigo, inicio } = await prepararTurno({ fin: Date.now() + 2 * MINUTO });
  const pagina = await l.recepcion.newPage();
  try {
    await pagina.goto(`/recepcion?fecha=${fechaEnLima(inicio)}`);
    const turno = fila(pagina, codigo);
    await expect(turno.getByRole("link", { name: "Finalizar turno" })).toBeVisible();
    await expect(turno).not.toContainText("Pendiente de cierre");
    await enLaBase((db) => db.query("UPDATE reserva SET fin = now() - interval '2 minutes 55 seconds' WHERE codigo = $1", [codigo]));
    await expect(turno).toContainText("Pendiente de cierre · 2 min");
    await expect(turno).toContainText("Pendiente de cierre · 3 min", { timeout: 10_000 });
    expect((await cerrar(codigo)).status()).toBe(201);
    await expect(turno).toContainText("Finalizada");
    await expect(turno).not.toContainText("Pendiente de cierre");
  } finally {
    await pagina.close();
  }
});
