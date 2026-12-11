import { randomInt, randomUUID } from "node:crypto";
import { expect, test, type BrowserContext } from "@playwright/test";
import { enLaBase } from "../../soporte/base-de-pruebas";
import { registrarPorApi, unJugadorNuevo } from "../../soporte/jugador-de-prueba";
import { fechaDeLima, prepararElLocal } from "../../soporte/local-de-prueba";
import { correosRecibidos } from "../../soporte/recuperacion-de-prueba";
import { guardarRegla } from "../../soporte/reglas-de-prueba";
import { separarPorApi } from "../../soporte/reserva-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";

const MOTIVO_INTERNO = "Fuga interna en tubería matriz sector norte";
let administracion: BrowserContext;
let canchaId: number;
let canchaNombre: string;
let diaOffset = 15;

test.beforeAll(async ({ browser }) => {
  await prepararElLocal(browser);
  administracion = await browser.newContext();
  await entrarComoAdministrador(await administracion.newPage());
  const regla = await guardarRegla(administracion.request, "/api/cancelacion/regla", {
    rangos: [{ desdeHoras: "0", porcentaje: "100", ofreceCredito: false }],
  });
  expect(regla.status(), await regla.text()).toBe(200);
  const { vigente } = (await (
    await administracion.request.get("/api/datos-del-local")
  ).json()) as { vigente: unknown };
  if (!vigente) {
    const guardado = await guardarRegla(administracion.request, "/api/datos-del-local", {
      razonSocial: "Local de pruebas de La Previa",
      ruc: "20131312955",
      direccion: "Av. América Sur 1234",
      distrito: "VICTOR_LARCO_HERRERA",
      celular: "987654321",
      fijo: "",
      correo: "contacto@example.com",
      horarioDeOficina: { dias: ["LUNES"], abre: "08:00", cierra: "16:00" },
    });
    expect(guardado.ok(), await guardado.text()).toBe(true);
  }
  canchaNombre = `Emergencia ${randomUUID().slice(0, 6)}`;
  const respuesta = await administracion.request.post("/api/canchas", {
    data: {
      canchas: [{
        nombre: canchaNombre,
        tipo: "FUTBOL_5",
        tieneIluminacion: true,
        caracteristicas: [],
        nota: "",
      }],
    },
  });
  expect(respuesta.status(), await respuesta.text()).toBe(201);
  canchaId = ((await respuesta.json()) as { id: number }[])[0].id;
});

test.afterAll(async () => {
  await administracion?.close();
});

async function crearReservaConfirmadaDelJugador(
  browser: Parameters<Parameters<typeof test>[1]>[0]["browser"],
) {
  const contexto = await browser.newContext();
  const jugador = unJugadorNuevo();
  await registrarPorApi(contexto.request, jugador);
  const fecha = fechaDeLima(diaOffset++);
  const codigo = await separarPorApi(contexto.request, {
    canchaId,
    fecha,
    desde: "08:30",
  });

  const reservaId = await enLaBase(async (db) => {
    const r = await db.query<{ id: number }>(
      `UPDATE reserva SET estado = 'confirmada', vence_en = NULL WHERE codigo = $1 RETURNING id`,
      [codigo],
    );
    return r.rows[0].id;
  });

  return { contexto, jugador, fecha, codigo, reservaId };
}

test("1. Caja muestra devoluciones fallidas y comprobantes rechazados y permite reintentar", async ({ browser }) => {
  const { contexto, codigo, reservaId } = await crearReservaConfirmadaDelJugador(browser);
  const numeroComprobante = randomInt(200_000, 999_999);
  const folio = `B001-${String(numeroComprobante).padStart(8, "0")}`;

  try {
    await enLaBase(async (db) => {
      const local = await db.query<{ id: number }>(
        `SELECT id FROM datos_del_local ORDER BY id DESC LIMIT 1`,
      );
      const intento = await db.query<{ id: number }>(
        `INSERT INTO intento_de_pago (reserva_id, objetivo, medio, monto, estado, codigo_de_cargo, resuelto_en)
         VALUES ($1, 'adelanto', 'tarjeta', 30.00, 'aprobado', $2, now())
         RETURNING id`,
        [reservaId, `chr_e2e_${randomUUID().slice(0, 12)}`],
      );
      await db.query(
        `INSERT INTO devolucion_en_linea (intento_de_pago_id, motivo, monto, estado, intentos, ultimo_intento_en, resuelta_en, mensaje)
         VALUES ($1, 'cancelacion', 30.00, 'fallida', 5, now(), now(), 'La pasarela rechazó el pedido temporalmente.')`,
        [intento.rows[0].id],
      );
      await db.query(
        `INSERT INTO comprobante (tipo, serie, numero, reserva_id, intento_de_pago_id, fecha_de_emision, emitido_en, datos_del_local_id, adquirente_tipo_de_documento, adquirente_numero_cifrado, adquirente_nombre_cifrado, descripcion, valor_de_venta, igv, total, valor_resumen, xml_cifrado, estado, codigo_de_respuesta, mensaje_de_respuesta, intentos, ultimo_intento_en)
         VALUES ('boleta', 'B001', $1, $2, $3, current_date, now(), $4, '1', 'v2:doc-e2e', 'v2:nom-e2e', 'Alquiler de cancha', 25.42, 4.58, 30.00, 'resumen-e2e', 'v2:xml-simulado', 'rechazado', '2324', 'RUC del emisor no coincide con el certificado.', 1, now())`,
        [numeroComprobante, reservaId, intento.rows[0].id, local.rows[0].id],
      );
    });

    const pagina = await administracion.newPage();
    try {
      await pagina.goto("/administracion/caja");
      const pestana = pagina.getByRole("tab", { name: /Con problemas/ });
      await expect(pestana).toBeVisible();
      await pestana.click();

      const tarjetaDevolucion = pagina.getByRole("listitem").filter({ hasText: codigo }).first();
      await expect(tarjetaDevolucion).toBeVisible();
      await expect(tarjetaDevolucion).toContainText("La pasarela rechazó el pedido temporalmente.");

      const tarjetaComprobante = pagina.getByRole("listitem").filter({ hasText: folio });
      await expect(tarjetaComprobante).toBeVisible();
      await expect(tarjetaComprobante).toContainText("Rechazado por SUNAT");
      await expect(tarjetaComprobante).toContainText("2324 · RUC del emisor no coincide con el certificado.");

      const desborde = await pagina.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(desborde).toBeLessThanOrEqual(0);

      await tarjetaDevolucion.getByRole("button", { name: `Reintentar devolución de ${codigo}` }).click();
      await expect(pagina.getByText("Devolución en línea completada.")).toBeVisible();
      await expect(pagina.getByRole("listitem").filter({ hasText: "La pasarela rechazó el pedido temporalmente." })).toHaveCount(0);

      const historial = await administracion.request.get("/api/historial?categoria=CAJA");
      expect(historial.status()).toBe(200);
      const { registros } = (await historial.json()) as {
        registros: { accion: string; sujeto: string }[];
      };
      expect(
        registros.some(
          (r) => r.accion === "REINTENTO_DE_DEVOLUCION" && r.sujeto.includes(codigo),
        ),
      ).toBe(true);
    } finally {
      await pagina.close();
    }
  } finally {
    await contexto.close();
  }
});

test("2. bloqueo por emergencia avisa al jugador por campana y correo sin exponer el motivo interno", async ({ browser, request }) => {
  const { contexto, jugador, fecha, codigo } = await crearReservaConfirmadaDelJugador(browser);
  try {
    const bloqueo = await administracion.request.post("/api/bloqueos", {
      data: {
        canchaIds: [canchaId],
        tipo: "EMERGENCIA",
        desdeAhora: false,
        desdeFecha: fecha,
        desdeHora: "08:00",
        hastaFecha: fecha,
        hastaHora: "11:00",
        motivo: MOTIVO_INTERNO,
      },
    });
    expect(bloqueo.status(), await bloqueo.text()).toBe(201);

    const paginaJugador = await contexto.newPage();
    try {
      await paginaJugador.goto("/inicio");
      await paginaJugador.getByRole("button", { name: /Avisos/ }).click();
      await expect(
        paginaJugador.getByRole("link", {
          name: new RegExp(
            `Tu reserva ${codigo} fue afectada por una emergencia: elige devolución, reprogramación o crédito`,
          ),
        }),
      ).toBeVisible();
      await expect(paginaJugador.getByText(MOTIVO_INTERNO)).toHaveCount(0);
    } finally {
      await paginaJugador.close();
    }

    const correos = await correosRecibidos(request, jugador.correo);
    const correo = correos.find((c) => c.asunto.includes(codigo));
    expect(correo).toBeDefined();
    expect(correo?.texto).toContain("devolución del 100 %");
    expect(correo?.texto).toContain("reprogramación sin costo");
    expect(correo?.texto).toContain("crédito");
    expect(correo?.texto).not.toContain(MOTIVO_INTERNO);
  } finally {
    await contexto.close();
  }
});
