import { randomUUID } from "node:crypto";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { enLaBase } from "../../soporte/base-de-pruebas";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";
import { fechaDeLima, prepararElLocal } from "../../soporte/local-de-prueba";
import { altaPorRecepcion, limpiarReservaDeRecepcion, pedirDesdeRecepcion, reservarPorRecepcion } from "../../soporte/recepcion-de-prueba";
import { entrarComoRecepcion } from "../../soporte/recepcionistas-de-prueba";
import { entrarComoAdministrador, iniciarSesion } from "../../soporte/sesiones-de-prueba";

let recepcion: BrowserContext;
let administracion: BrowserContext;
let autor: Awaited<ReturnType<typeof entrarComoRecepcion>>;
let canchaId: number;
let creadas: string[];
const MINUTO = 60_000;
const ruta = (codigo: string) => `/recepcion/reservas/${codigo}/finalizacion`;
const api = (codigo: string) => `/api${ruta(codigo)}`;
const fila = (pagina: Page, codigo: string) => pagina.getByRole("list", { name: "Turnos del día" }).getByRole("listitem").filter({ hasText: codigo });
const cerrar = (codigo: string, data: object = {}) => recepcion.request.post(api(codigo), { data });
const fechaEnLima = (instante: number) => new Date(instante - 5 * 60 * MINUTO).toISOString().slice(0, 10);

async function prepararTurno({ fin = Date.now() + 20 * MINUTO, pagado = true, estado = "en_juego", titularId = undefined as number | undefined } = {}) {
  const id = titularId ?? (await altaPorRecepcion(recepcion.request)).cliente.id;
  const { codigo } = await reservarPorRecepcion(recepcion.request, { canchaId, fecha: fechaDeLima(8), desde: "08:30" }, id, {
    monto: pagado ? "60.00" : "30.00", metodo: "EFECTIVO",
  });
  creadas.push(codigo);
  const inicio = fin - 60 * MINUTO;
  const checkIn = Math.min(inicio, Date.now());
  await enLaBase((db) => db.query(
    `UPDATE reserva SET inicio = $2::timestamptz, fin = $3::timestamptz,
      check_in_en = $4::timestamptz, check_in_por_id = $5, estado = $6::text::estado_de_reserva,
      vence_en = CASE WHEN $6 = 'pendiente_de_pago' THEN now() + interval '15 minutes' END
      WHERE codigo = $1`,
    [codigo, new Date(inicio).toISOString(), new Date(fin).toISOString(), new Date(checkIn).toISOString(), autor.id, estado],
  ));
  return { codigo, inicio, fin, checkIn };
}

async function guardada(codigo: string) {
  return enLaBase(async (db) => {
    const { rows } = await db.query<{
      estado: string; fin: Date; fin_real: Date | null; finalizada_en: Date | null; finalizada_por_id: number | null;
    }>("SELECT estado, fin, fin_real, finalizada_en, finalizada_por_id FROM reserva WHERE codigo = $1", [codigo]);
    return rows[0];
  });
}

async function prestar(codigo: string, decisionDelCargo?: "ACEPTADO" | "RECHAZADO") {
  const creado = await administracion.request.post("/api/adicionales", {
    data: { nombre: `Material HU17 ${randomUUID().slice(0, 8)}`, precio: "30.00" },
  });
  expect(creado.status(), await creado.text()).toBe(201);
  const { id: adicionalId } = await creado.json();
  const url = `/api/recepcion/reservas/${codigo}/material`;
  expect((await recepcion.request.post(`${url}/entregas`, { data: { adicionalId, cantidadEntregada: 1 } })).status()).toBe(200);
  if (decisionDelCargo) {
    const data = { materiales: [{ adicionalId, devueltasEnBuenEstado: 0 }], decisionDelCargo };
    expect((await recepcion.request.post(`${url}/devolucion`, { data })).status()).toBe(201);
  }
}

async function confirmarEnPantalla(pagina: Page) {
  await pagina.getByRole("button", { name: "Confirmar finalización" }).click();
  await expect(pagina.getByRole("heading", { name: "Turno finalizado" })).toBeVisible();
}

test.beforeAll(async ({ browser }) => {
  await prepararElLocal(browser);
  administracion = await browser.newContext();
  await entrarComoAdministrador(await administracion.newPage());
  const cancha = await administracion.request.post("/api/canchas", {
    data: { canchas: [{
      nombre: `Cierre HU17 ${randomUUID().slice(0, 8)}`, tipo: "FUTBOL_5",
      tieneIluminacion: true, caracteristicas: [], nota: "",
    }] },
  });
  expect(cancha.status(), await cancha.text()).toBe(201);
  canchaId = (await cancha.json())[0].id;
  const regla = await administracion.request.put("/api/cancelacion/regla", {
    data: { rangos: [{ desdeHoras: "0", porcentaje: "100", ofreceCredito: false }] },
  });
  expect(regla.status(), await regla.text()).toBe(200);
  recepcion = await browser.newContext();
  autor = await entrarComoRecepcion(await recepcion.newPage());
});

test.beforeEach(() => { creadas = []; });
test.afterEach(async () => { for (const codigo of creadas) await limpiarReservaDeRecepcion(codigo); });
test.afterAll(async () => {
  await recepcion?.close();
  await administracion?.close();
});

test("HU17 · 1. rechaza todos los estados distintos de en juego", async () => {
  for (const estado of ["pendiente_de_pago", "pendiente_de_validacion", "confirmada", "expirada", "cancelada", "ausente", "finalizada"]) {
    const { codigo } = await prepararTurno({ estado });
    const respuesta = await cerrar(codigo);
    expect(respuesta.status(), await respuesta.text()).toBe(409);
    const motivo = estado === "finalizada" ? "ya se finalizó"
      : estado === "pendiente_de_validacion" ? "pendiente de validación" : estado.replaceAll("_", " ");
    expect((await respuesta.json()).message).toContain(motivo);
    expect(await guardada(codigo)).toMatchObject({ estado, fin_real: null, finalizada_en: null });
    await limpiarReservaDeRecepcion(codigo);
  }
});

test("HU17 · 2. cierra antes del fin y conserva ocupado el bloque programado", async () => {
  const { codigo, fin } = await prepararTurno();
  const cierre = await cerrar(codigo);
  expect(cierre.status(), await cierre.text()).toBe(201);
  expect(Date.parse((await cierre.json()).finReal)).toBeLessThan(fin);
  await limpiarReservaDeRecepcion(codigo);

  const fecha = fechaDeLima(1);
  const desde = "08:30";
  const { cliente } = await altaPorRecepcion(recepcion.request);
  const futura = await reservarPorRecepcion(recepcion.request, { fecha, desde, canchaId }, cliente.id, { monto: "60.00", metodo: "EFECTIVO" });
  creadas.push(futura.codigo);
  await enLaBase((db) => db.query("UPDATE reserva SET estado = 'en_juego', check_in_en = now(), check_in_por_id = $2 WHERE codigo = $1", [futura.codigo, autor.id]));
  expect((await cerrar(futura.codigo)).status()).toBe(201);
  const mapa = await (await recepcion.request.get(`/api/disponibilidad?fecha=${fecha}`)).json();
  const futbol5 = mapa.tipos.find((item: { tipo: string }) => item.tipo === "FUTBOL_5");
  const turno = futbol5.turnos.find((item: { desde: string }) => item.desde === desde);
  expect(turno.canchas).toContainEqual({ canchaId, estado: "OCUPADO" });
  const intento = await pedirDesdeRecepcion(recepcion.request, { fecha, desde, canchaId }, cliente.id, { monto: "60.00", metodo: "EFECTIVO" });
  expect(intento.status(), await intento.text()).toBe(409);
});

test("HU17 · 3. detecta y rechaza los tres bloqueos antes de escribir", async () => {
  for (const clave of ["saldo", "devolucion", "cargo"]) {
    const { codigo } = await prepararTurno({ pagado: clave !== "saldo" });
    if (clave !== "saldo") {
      const previa = await recepcion.request.get(api(codigo));
      expect((await previa.json()).faltantes).toEqual({});
    }
    if (clave === "devolucion") await prestar(codigo);
    if (clave === "cargo") await prestar(codigo, "ACEPTADO");
    const revision = await recepcion.request.get(api(codigo));
    expect(revision.status()).toBe(200);
    expect(Object.keys((await revision.json()).faltantes)).toEqual([clave]);
    expect((await cerrar(codigo)).status()).toBe(409);
    expect(await guardada(codigo)).toMatchObject({ estado: "en_juego", fin_real: null });
    await limpiarReservaDeRecepcion(codigo);
  }
});

test("HU17 · 4. indica el concepto y el importe exacto del cargo pendiente", async () => {
  const { codigo } = await prepararTurno();
  await prestar(codigo, "ACEPTADO");
  const pagina = await recepcion.newPage();
  try {
    await pagina.goto(ruta(codigo));
    await expect(pagina.getByText("Falta cobrar S/ 30.00 por material perdido o roto.")).toBeVisible();
    await expect(pagina.getByRole("button", { name: "Confirmar finalización" })).toHaveCount(0);
    const respuesta = await cerrar(codigo);
    expect(await respuesta.json()).toMatchObject({
      message: "Falta cobrar S/ 30.00 por material perdido o roto.",
    });
  } finally {
    await pagina.close();
  }
});

test("HU17 · 5. cierra con cargo rechazado y lo muestra en ambas agendas", async () => {
  const { codigo, inicio } = await prepararTurno();
  await prestar(codigo, "RECHAZADO");
  expect((await cerrar(codigo)).status()).toBe(201);
  for (const [contexto, agenda] of [[recepcion, "/recepcion"], [administracion, "/administracion/agenda"]] as const) {
    const pagina = await contexto.newPage();
    try {
      await pagina.goto(`${agenda}?fecha=${fechaEnLima(inicio)}`);
      await expect(fila(pagina, codigo)).toContainText("Finalizada");
      await expect(fila(pagina, codigo)).toContainText(/Cargo de material rechazado · Pendiente · S\/\s*30\.00/);
    } finally {
      await pagina.close();
    }
  }
  const guardado = await enLaBase((db) => db.query(
    `SELECT d.estado_del_cargo, d.decision_del_cargo,
      EXISTS(SELECT 1 FROM pago p WHERE p.reserva_id = r.id AND p.concepto = 'material') AS pagado
      FROM reserva r JOIN devolucion_de_material d ON d.reserva_id = r.id WHERE r.codigo = $1`, [codigo],
  ));
  expect(guardado.rows).toEqual([{ estado_del_cargo: "pendiente", decision_del_cargo: "rechazado", pagado: false }]);
});

test("HU17 · 6. finaliza desde la agenda y guarda autor y hora sin mover el fin", async () => {
  const { codigo, inicio, fin } = await prepararTurno();
  const pagina = await recepcion.newPage();
  try {
    await pagina.goto(`/recepcion?fecha=${fechaEnLima(inicio)}`);
    await fila(pagina, codigo).getByRole("link", { name: "Finalizar turno" }).click();
    await confirmarEnPantalla(pagina);
    expect(await guardada(codigo)).toMatchObject({
      estado: "finalizada", fin: new Date(fin), fin_real: expect.any(Date), finalizada_por_id: autor.id,
    });
  } finally {
    await pagina.close();
  }
});

test("HU17 · 7. usa la hora de confirmación y valida la edición tardía", async () => {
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
  const pagina = await recepcion.newPage();
  try {
    await pagina.goto(ruta(codigo));
    await pagina.getByLabel("Indicar otra hora real de término").check();
    await pagina.getByLabel("Fecha y hora real de término (Lima)").fill(`${fechaDeLima()}T00:00`);
    await confirmarEnPantalla(pagina);
    expect((await guardada(codigo)).fin_real).toEqual(new Date(medianoche));
  } finally {
    await pagina.close();
  }
});

test("HU17 · 8. al revisar sin confirmar el sistema no inventa la hora real", async () => {
  const { codigo } = await prepararTurno({ fin: Date.now() - MINUTO });
  const pagina = await recepcion.newPage();
  try {
    await pagina.goto(ruta(codigo));
    await expect(pagina.getByRole("heading", { name: `Revisión de la reserva ${codigo}` })).toBeVisible();
  } finally {
    await pagina.close();
  }
  expect(await guardada(codigo)).toMatchObject({ estado: "en_juego", fin_real: null, finalizada_en: null });
});

test("HU17 · 9. dos sesiones dejan un solo cierre y el check-in no reabre", async ({ browser }) => {
  const otra = await browser.newContext();
  try {
    const segunda = await entrarComoRecepcion(await otra.newPage());
    const { codigo } = await prepararTurno();
    const respuestas = await Promise.all([cerrar(codigo), otra.request.post(api(codigo), { data: {} })]);
    expect(respuestas.map((r) => r.status()).sort()).toEqual([201, 409]);
    expect((await respuestas.find((r) => r.status() === 409)!.json()).message).toContain("ya se finalizó");
    const resultado = await guardada(codigo);
    expect(resultado.finalizada_por_id).toBe(respuestas[0].status() === 201 ? autor.id : segunda.id);
    expect((await recepcion.request.post(`/api/recepcion/reservas/${codigo}/check-in`, { data: {} })).status()).toBe(409);
    expect(await guardada(codigo)).toEqual(resultado);
    const registros = await enLaBase((db) => db.query(
      "SELECT id FROM historial_de_cambios WHERE accion = 'FINALIZACION' AND sujeto = $1", [`Reserva ${codigo}`],
    ));
    expect(registros.rowCount).toBe(1);
  } finally {
    await otra.close();
  }
});

test("HU17 · 10. el historial muestra fecha, hora y autor de la finalización", async () => {
  const { codigo } = await prepararTurno();
  expect((await cerrar(codigo)).status()).toBe(201);
  const resultado = await guardada(codigo);
  const consulta = await administracion.request.get("/api/historial?categoria=RESERVAS&accion=FINALIZACION");
  expect(consulta.status()).toBe(200);
  expect((await consulta.json()).registros).toEqual([
    expect.objectContaining({
      accion: "FINALIZACION", sujeto: `Reserva ${codigo}`, ocurridoEn: resultado.finalizada_en!.toISOString(),
      autor: expect.objectContaining({ nombre: expect.stringContaining(autor.apellidos) }),
    }),
  ]);
  const pagina = await administracion.newPage();
  try {
    await pagina.goto("/administracion/historial?categoria=RESERVAS&accion=FINALIZACION");
    const registro = pagina.getByRole("listitem").filter({ hasText: `Reserva ${codigo}` });
    await expect(registro).toContainText(autor.apellidos);
    await expect(registro.locator("time")).toHaveAttribute("datetime", resultado.finalizada_en!.toISOString());
  } finally {
    await pagina.close();
  }
});

test("HU17 · 11. el titular ve la reserva finalizada y abre su detalle", async ({ browser, page }) => {
  const registro = await browser.newContext();
  const jugador = await registrarPorApi(registro.request);
  await registro.close();

  const busqueda = await recepcion.request.post("/api/recepcion/clientes/buscar", {
    data: { tipoDocumento: "DNI", numeroDocumento: jugador.numeroDocumento },
  });
  expect(busqueda.status(), await busqueda.text()).toBe(200);
  const [titular] = await busqueda.json();
  const { codigo, inicio } = await prepararTurno({ titularId: titular.id });

  const agenda = await recepcion.newPage();
  try {
    await agenda.goto(`/recepcion?fecha=${fechaEnLima(inicio)}`);
    await fila(agenda, codigo).getByRole("link", { name: "Finalizar turno" }).click();
    await confirmarEnPantalla(agenda);

    await iniciarSesion(page, jugador.correo, jugador.contrasena);
    await expect(page).toHaveURL("/inicio");
    await page.getByRole("link", { name: "Mis reservas" }).click();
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

test("HU17 · 12. la agenda alerta al vencer, actualiza el tiempo y quita la alerta al cerrar", async () => {
  const { codigo, inicio } = await prepararTurno({ fin: Date.now() + 2 * MINUTO });
  const pagina = await recepcion.newPage();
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

test("HU17 · seguridad de permisos, código, hora y autor de sesión", async ({ browser }) => {
  const { codigo } = await prepararTurno();
  const contexto = await browser.newContext();
  try {
    for (const metodo of ["get", "post"] as const) {
      expect((await contexto.request[metodo](api(codigo))).status()).toBe(401);
      expect((await administracion.request[metodo](api(codigo))).status()).toBe(403);
    }
    await registrarPorApi(contexto.request);
    expect((await contexto.request.post(api(codigo), { data: {} })).status()).toBe(403);
    expect((await cerrar("invalido")).status()).toBe(404);
    expect((await cerrar("ABCDEF")).status()).toBe(404);
    for (const data of [{ autorId: autor.id }, { finReal: null }, { finReal: "2026-11-29T10:00" }, { estado: "FINALIZADA" }]) {
      expect((await cerrar(codigo, data)).status()).toBe(400);
    }
    expect(await guardada(codigo)).toMatchObject({ estado: "en_juego", fin_real: null, finalizada_por_id: null });
  } finally {
    await contexto.close();
  }
});
