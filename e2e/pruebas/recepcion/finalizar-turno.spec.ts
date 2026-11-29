import { expect, test } from "@playwright/test";
import { enLaBase } from "../../soporte/base-de-pruebas";
import { api, confirmarEnPantalla, fechaEnLima, fila, guardada, ruta, usarLocalDeFinalizacion } from "../../soporte/finalizacion-de-prueba";
import { fechaDeLima } from "../../soporte/local-de-prueba";
import { altaPorRecepcion, limpiarReservaDeRecepcion, pedirDesdeRecepcion, reservarPorRecepcion } from "../../soporte/recepcion-de-prueba";

// Antes de finalizar: el estado, lo que falta y el cargo rechazado; y el cierre desde la agenda.
const { l, cerrar, prepararTurno, prestar } = usarLocalDeFinalizacion();

test("solo finaliza una reserva en juego y rechaza los demás estados con su motivo", async () => {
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

test("cierra antes del fin y el resto del turno sigue ocupado", async () => {
  const { codigo, fin } = await prepararTurno();
  const cierre = await cerrar(codigo);
  expect(cierre.status(), await cierre.text()).toBe(201);
  expect(Date.parse((await cierre.json()).finReal)).toBeLessThan(fin);
  await limpiarReservaDeRecepcion(codigo);

  const fecha = fechaDeLima(1);
  const desde = "08:30";
  const { cliente } = await altaPorRecepcion(l.recepcion.request);
  const futura = await reservarPorRecepcion(l.recepcion.request, { fecha, desde, canchaId: l.canchaId }, cliente.id, { monto: "60.00", metodo: "EFECTIVO" });
  l.creadas.push(futura.codigo);
  await enLaBase((db) => db.query("UPDATE reserva SET estado = 'en_juego', check_in_en = now(), check_in_por_id = $2 WHERE codigo = $1", [futura.codigo, l.autor.id]));
  expect((await cerrar(futura.codigo)).status()).toBe(201);
  const mapa = await (await l.recepcion.request.get(`/api/disponibilidad?fecha=${fecha}`)).json();
  const futbol5 = mapa.tipos.find((item: { tipo: string }) => item.tipo === "FUTBOL_5");
  const turno = futbol5.turnos.find((item: { desde: string }) => item.desde === desde);
  expect(turno.canchas).toContainEqual({ canchaId: l.canchaId, estado: "OCUPADO" });
  const intento = await pedirDesdeRecepcion(l.recepcion.request, { fecha, desde, canchaId: l.canchaId }, cliente.id, { monto: "60.00", metodo: "EFECTIVO" });
  expect(intento.status(), await intento.text()).toBe(409);
});

test("no cierra con saldo, material sin devolver o cargo aceptado sin cobrar", async () => {
  for (const clave of ["saldo", "devolucion", "cargo"]) {
    const { codigo } = await prepararTurno({ pagado: clave !== "saldo" });
    if (clave !== "saldo") {
      const previa = await l.recepcion.request.get(api(codigo));
      expect((await previa.json()).faltantes).toEqual({});
    }
    if (clave === "devolucion") await prestar(codigo);
    if (clave === "cargo") await prestar(codigo, "ACEPTADO");
    const revision = await l.recepcion.request.get(api(codigo));
    expect(revision.status()).toBe(200);
    expect(Object.keys((await revision.json()).faltantes)).toEqual([clave]);
    expect((await cerrar(codigo)).status()).toBe(409);
    expect(await guardada(codigo)).toMatchObject({ estado: "en_juego", fin_real: null });
    await limpiarReservaDeRecepcion(codigo);
  }
});

test("dice el concepto y el importe exacto del cargo pendiente", async () => {
  const { codigo } = await prepararTurno();
  await prestar(codigo, "ACEPTADO");
  const pagina = await l.recepcion.newPage();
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

test("cierra con un cargo rechazado, que queda pendiente en las dos agendas", async () => {
  const { codigo, inicio } = await prepararTurno();
  await prestar(codigo, "RECHAZADO");
  expect((await cerrar(codigo)).status()).toBe(201);
  for (const [contexto, agenda] of [[l.recepcion, "/recepcion"], [l.administracion, "/administracion/agenda"]] as const) {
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

test("finaliza desde la agenda y guarda autor y hora sin mover el fin", async () => {
  const { codigo, inicio, fin } = await prepararTurno();
  const pagina = await l.recepcion.newPage();
  try {
    await pagina.goto(`/recepcion?fecha=${fechaEnLima(inicio)}`);
    await fila(pagina, codigo).getByRole("link", { name: "Finalizar turno" }).click();
    await confirmarEnPantalla(pagina);
    expect(await guardada(codigo)).toMatchObject({
      estado: "finalizada", fin: new Date(fin), fin_real: expect.any(Date), finalizada_por_id: l.autor.id,
    });
  } finally {
    await pagina.close();
  }
});
