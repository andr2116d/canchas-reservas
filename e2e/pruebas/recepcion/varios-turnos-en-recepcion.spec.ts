import { expect, test } from "@playwright/test";
import { enLaBase } from "../../soporte/base-de-pruebas";
import { fila, MINUTO, ruta, usarLocalDeFinalizacion } from "../../soporte/finalizacion-de-prueba";
import { fechaDeLima } from "../../soporte/local-de-prueba";
import { altaPorRecepcion, limpiarReservaDeRecepcion } from "../../soporte/recepcion-de-prueba";

const { l } = usarLocalDeFinalizacion();

test("recepción separa 3 turnos seguidos, quita los últimos 2 y las horas vuelven a quedar libres", async () => {
  const fecha = fechaDeLima(4);
  const { cliente } = await altaPorRecepcion(l.recepcion.request);
  const creada = await l.recepcion.request.post("/api/recepcion/reservas", {
    data: {
      titularId: cliente.id,
      canchaId: l.canchaId,
      fecha,
      desde: "18:30",
      turnos: 3,
      precio: "240.00",
      adelanto: "120.00",
      cobro: { monto: "120.00", metodo: "EFECTIVO" },
    },
  });
  expect(creada.status(), await creada.text()).toBe(201);
  const { codigo } = (await creada.json()) as { codigo: string };
  l.creadas.push(codigo);

  const pagina = await l.recepcion.newPage();
  try {
    await pagina.goto(`/recepcion?fecha=${fecha}`);
    await expect(fila(pagina, codigo)).toContainText("18:30–21:30");
    await fila(pagina, codigo).getByRole("link", { name: "Quitar turnos" }).click();

    await expect(pagina.getByRole("heading", { name: new RegExp(`Reserva ${codigo}`) })).toBeVisible();
    await pagina.getByRole("button", { name: "Quitar 2 turnos" }).click();
    await expect(pagina.getByRole("button", { name: /19:30 – 20:30.*Se libera/ })).toBeVisible();
    await expect(pagina.getByRole("button", { name: /20:30 – 21:30.*Se libera/ })).toBeVisible();

    await pagina.getByRole("button", { name: "Confirmar y liberar 2 turnos" }).click();
    await expect(pagina.getByRole("heading", { name: "Turnos quitados" })).toBeVisible();
    await expect(pagina.getByText(/hasta las 19:30/)).toBeVisible();

    // Las horas 19:30 y 20:30 quedan disponibles de inmediato en el mapa.
    const mapa = await (await l.recepcion.request.get(`/api/disponibilidad?fecha=${fecha}`)).json();
    const futbol5 = mapa.tipos.find((t: { tipo: string }) => t.tipo === "FUTBOL_5");
    for (const hora of ["19:30", "20:30"]) {
      const turno = futbol5.turnos.find((t: { desde: string }) => t.desde === hora);
      expect(turno.canchas).toContainEqual({ canchaId: l.canchaId, estado: "DISPONIBLE" });
    }
  } finally {
    await pagina.close();
  }
});

test("en juego con horas sin empezar permite marcar «Se fueron antes» y libera solo las que no empezaron", async () => {
  const fecha = fechaDeLima(5);
  const { cliente } = await altaPorRecepcion(l.recepcion.request);
  const creada = await l.recepcion.request.post("/api/recepcion/reservas", {
    data: {
      titularId: cliente.id,
      canchaId: l.canchaId,
      fecha,
      desde: "18:30",
      turnos: 3,
      precio: "240.00",
      adelanto: "120.00",
      cobro: { monto: "240.00", metodo: "EFECTIVO" },
    },
  });
  expect(creada.status(), await creada.text()).toBe(201);
  const { codigo } = (await creada.json()) as { codigo: string };
  l.creadas.push(codigo);

  // Colocamos el primer turno en curso (empezó hace 20 min) y los 2 siguientes sin empezar.
  const t1Inicio = Date.now() - 20 * MINUTO;
  const t2Inicio = t1Inicio + 60 * MINUTO;
  const t3Inicio = t2Inicio + 60 * MINUTO;
  const t3Fin = t3Inicio + 60 * MINUTO;
  await enLaBase(async (db) => {
    await db.query("BEGIN");
    try {
      const { rows } = await db.query<{ id: number }>("SELECT id FROM reserva WHERE codigo = $1 FOR UPDATE", [codigo]);
      const id = rows[0].id;
      await db.query(
        `UPDATE reserva SET inicio = $2::timestamptz, fin = $3::timestamptz,
          estado = 'en_juego', check_in_en = $2::timestamptz, check_in_por_id = $4
          WHERE id = $1`,
        [id, new Date(t1Inicio).toISOString(), new Date(t3Fin).toISOString(), l.autor.id],
      );
      const { rows: turnos } = await db.query<{ id: number }>(
        "SELECT id FROM turno_de_reserva WHERE reserva_id = $1 ORDER BY inicio",
        [id],
      );
      const rangos = [[t1Inicio, t2Inicio], [t2Inicio, t3Inicio], [t3Inicio, t3Fin]];
      for (let i = 0; i < turnos.length; i++) {
        await db.query(
          "UPDATE turno_de_reserva SET inicio = $2::timestamptz, fin = $3::timestamptz WHERE id = $1",
          [turnos[i].id, new Date(rangos[i][0]).toISOString(), new Date(rangos[i][1]).toISOString()],
        );
      }
      await db.query("COMMIT");
    } catch (error) {
      await db.query("ROLLBACK");
      throw error;
    }
  });

  const pagina = await l.recepcion.newPage();
  try {
    await pagina.goto(ruta(codigo));
    await pagina.getByRole("checkbox", { name: /Se fueron antes/i }).click();
    await expect(pagina.getByText(/No se devuelve dinero/i)).toBeVisible();
    await expect(pagina.getByText(/no se puede deshacer/i)).toBeVisible();
    await pagina.getByRole("button", { name: "Confirmar que se fueron antes" }).click();
    await expect(pagina.getByRole("heading", { name: "Turno finalizado" })).toBeVisible();
    await expect(pagina.getByText(/Quedaron libres/)).toBeVisible();

    const liberados = await enLaBase(async (db) => {
      const { rows } = await db.query<{ liberado: boolean }>(
        `SELECT t.liberado_en IS NOT NULL AS liberado
         FROM turno_de_reserva t JOIN reserva r ON r.id = t.reserva_id
         WHERE r.codigo = $1 ORDER BY t.inicio`,
        [codigo],
      );
      return rows.map((r) => r.liberado);
    });
    expect(liberados).toEqual([false, true, true]);
  } finally {
    await pagina.close();
    await limpiarReservaDeRecepcion(codigo);
    l.creadas = l.creadas.filter((c) => c !== codigo);
  }
});
