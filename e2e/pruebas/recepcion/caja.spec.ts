import { randomUUID } from "node:crypto";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { enLaBase } from "../../soporte/base-de-pruebas";
import { fechaDeLima, prepararElLocal } from "../../soporte/local-de-prueba";
import { altaPorRecepcion, reservarPorRecepcion } from "../../soporte/recepcion-de-prueba";
import { entrarComoRecepcion } from "../../soporte/recepcionistas-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";
import { guardarRegla } from "../../soporte/reglas-de-prueba";
import { conDetallePorTurno } from "../../soporte/cancelacion-en-la-base";

const propia = "/api/recepcion/caja";
const todas = "/api/administracion/caja/cierres";
const motivo = "El conteo inicial incluyó un billete de más.";
let recepcion: BrowserContext;
let administracion: BrowserContext;
let pagina: Page;
let titular: Awaited<ReturnType<typeof entrarComoRecepcion>>;
let canchaId: number;
let turno = 0;

test.beforeAll(async ({ browser }) => {
  await prepararElLocal(browser);
  administracion = await browser.newContext();
  await entrarComoAdministrador(await administracion.newPage());
  const regla = await guardarRegla(administracion.request, "/api/cancelacion/regla", { rangos: [{ desdeHoras: "0", porcentaje: "100", ofreceCredito: false }] });
  expect(regla.status(), await regla.text()).toBe(200);
  const respuesta = await administracion.request.post("/api/canchas", {
    data: { canchas: [{ nombre: `Caja ${randomUUID().slice(0, 8)}`, tipo: "FUTBOL_5",
      tieneIluminacion: true, caracteristicas: [], nota: "" }] },
  });
  expect(respuesta.status(), await respuesta.text()).toBe(201);
  canchaId = ((await respuesta.json()) as { id: number }[])[0].id;
});

test.beforeEach(async ({ browser }) => {
  recepcion = await browser.newContext();
  pagina = await recepcion.newPage();
  titular = await entrarComoRecepcion(pagina);
});
test.afterEach(async () => { await recepcion?.close(); });
test.afterAll(async () => { await administracion?.close(); });

async function reserva() {
  const { cliente } = await altaPorRecepcion(recepcion.request);
  const { codigo } = await reservarPorRecepcion(
    recepcion.request, { canchaId, fecha: fechaDeLima(7 + turno++), desde: "08:30" },
    cliente.id, { monto: "30.00", metodo: "EFECTIVO" },
  );
  return codigo;
}

const numero = () => String(BigInt(`0x${randomUUID().replaceAll("-", "").slice(0, 11)}`));

function agregarPago(codigo: string, concepto: "saldo" | "material", metodo: "efectivo" | "yape" | "plin", monto: string, operacion: string | null = null) {
  return enLaBase((db) => db.query(
    `INSERT INTO pago (reserva_id, concepto, metodo, monto, numero_operacion, registrado_por_id, registrado_en)
     SELECT id, $2::concepto_de_pago, $3::metodo_de_pago, $4, $5, $6, now() FROM reserva WHERE codigo = $1`,
    [codigo, concepto, metodo, monto, operacion, titular.id],
  ));
}

interface Caja {
  version: string;
  efectivoEsperado: number;
  filas: { concepto: string; metodo: string; cobrado: number; devuelto: number; neto: number }[];
  operaciones: { numeroOperacion: string }[];
  pendientes: { id: number; cierreId: number }[];
}

async function consultar(): Promise<Caja> {
  const respuesta = await recepcion.request.get(propia);
  expect(respuesta.status(), await respuesta.text()).toBe(200);
  return (await respuesta.json()) as Caja;
}

function cerrar(version: string, efectivoContado = "0", observacion?: string) {
  return recepcion.request.post(`${propia}/cierres`, { data: { version, efectivoContado, observacion } });
}

async function crearCierre(contado = "0", observacion?: string) {
  const respuesta = await cerrar((await consultar()).version, contado, observacion);
  expect(respuesta.status(), await respuesta.text()).toBe(201);
  return ((await respuesta.json()) as { id: number }).id;
}

const reabrir = (id: number, texto = motivo) =>
  administracion.request.post(`${todas}/${id}/reaperturas`, { data: { motivo: texto } });
const abrirCaja = () => pagina.goto("/recepcion/caja");
const conteo = () => pagina.getByLabel("Efectivo contado");
const observacion = () => pagina.getByLabel("Observación");
const botonCerrar = () => pagina.getByRole("button", { name: "Cerrar caja", exact: true });

test("1. solo recepción con sesión activa cierra los movimientos propios", async ({ request }) => {
  const codigo = await reserva();
  await enLaBase((db) => db.query(
    `INSERT INTO pago (reserva_id, concepto, metodo, monto, registrado_por_id, registrado_en)
     SELECT id, 'saldo', 'efectivo', 20, (SELECT id FROM usuario WHERE rol = 'administrador' LIMIT 1), now()
     FROM reserva WHERE codigo = $1`, [codigo],
  ));
  expect((await consultar()).efectivoEsperado).toBe(3000);
  expect((await request.post(`${propia}/cierres`, { data: {} })).status()).toBe(401);
  expect((await administracion.request.post(`${propia}/cierres`, { data: {} })).status()).toBe(403);
  await crearCierre("30");
  expect((await consultar()).efectivoEsperado).toBe(0);
});

test("2. incluye cobros y devoluciones entregadas y excluye el crédito y lo pendiente", async () => {
  const dinero = await reserva();
  const credito = await reserva();
  await agregarPago(dinero, "saldo", "efectivo", "30");
  await agregarPago(dinero, "material", "efectivo", "5");
  await enLaBase(async (db) => {
    await db.query(
      conDetallePorTurno(`INSERT INTO cancelacion_de_reserva (reserva_id, cancelada_en, cancelada_por_id, minutos_de_anticipacion,
         desde_horas, porcentaje, pagado, devolucion_en_dinero, devolucion_en_credito, retenido, motivo)
       SELECT id, now(), $3, 0, 0, 100, 30, CASE WHEN codigo = $1 THEN 30 ELSE 0 END,
         CASE WHEN codigo = $2 THEN 30 ELSE 0 END, 0, 'a_pedido_del_cliente'
       FROM reserva WHERE codigo IN ($1, $2)`), [dinero, credito, titular.id],
    );
    await db.query(
      `INSERT INTO devolucion_entregada (reserva_id, monto, metodo, entregada_por_id, entregada_en)
       SELECT id, 10, 'efectivo', $2, now() FROM reserva WHERE codigo = $1`, [dinero, titular.id],
    );
    await db.query(
      `INSERT INTO credito_habilitado (reserva_id, titular_id, monto, habilitado_por_id, habilitado_en)
       SELECT id, titular_id, 30, $2, now() FROM reserva WHERE codigo = $1`, [credito, titular.id],
    );
  });
  const caja = await consultar();
  expect(caja.efectivoEsperado).toBe(8500);
  expect(caja.filas).toContainEqual({ concepto: "DEVOLUCION", metodo: "EFECTIVO", cobrado: 0, devuelto: 1000, neto: -1000 });
  await crearCierre("85");
  expect((await consultar()).efectivoEsperado).toBe(0);
});

test("3. presenta cobrado, devuelto y neto por método y concepto con céntimos", async () => {
  const codigo = await reserva();
  await agregarPago(codigo, "saldo", "yape", "20.15", numero());
  await abrirCaja();
  await expect(pagina.getByRole("heading", { name: "Resumen de movimientos" })).toBeVisible();
  const caja = await consultar();
  expect(caja.filas).toHaveLength(12);
  expect(caja.filas).toContainEqual({ concepto: "SALDO", metodo: "YAPE", cobrado: 2015, devuelto: 0, neto: 2015 });
  await expect(pagina.getByText(/20\.15/).first()).toBeVisible();
});

test("4. lista las operaciones de Yape y Plin con hora y monto", async () => {
  const codigo = await reserva();
  const yape = numero();
  const plin = numero();
  await agregarPago(codigo, "saldo", "yape", "30", yape);
  await agregarPago(codigo, "material", "plin", "5", plin);
  await abrirCaja();
  const operaciones = pagina.getByRole("list", { name: "Operaciones de Yape y Plin" });
  for (const [operacion, metodo, monto] of [[yape, "Yape", "30.00"], [plin, "Plin", "5.00"]]) {
    const fila = operaciones.getByRole("listitem").filter({ hasText: operacion });
    await expect(fila).toContainText(metodo);
    await expect(fila).toContainText(monto);
    await expect(fila.locator("time")).toHaveText(/^\d{2}:\d{2}$/);
  }
});

test("5. valida el efectivo contado tanto en la pantalla como en el servidor", async () => {
  await abrirCaja();
  await botonCerrar().click();
  await expect(pagina.getByText("Ingresa el monto.")).toBeVisible();
  const { version } = await consultar();
  for (const invalido of ["", "-1", "1.001", "100000"]) {
    const respuesta = await cerrar(version, invalido);
    expect(respuesta.status()).toBe(400);
    expect((await respuesta.json()).errores.efectivoContado).toBeTruthy();
  }
  await conteo().fill("0");
  await expect(pagina.getByText(/Sin diferencia/)).toBeVisible();
  await conteo().fill("99999.99");
  await expect(pagina.getByText(/Sobrante/)).toBeVisible();
});

test("6. muestra sobrante, faltante y caja sin diferencia", async () => {
  await reserva();
  await abrirCaja();
  await conteo().fill("30.01");
  await expect(pagina.getByText(/Sobrante.*0\.01/)).toBeVisible();
  await conteo().fill("29.99");
  await expect(pagina.getByText(/Faltante.*0\.01/)).toBeVisible();
  await conteo().fill("30");
  await expect(pagina.getByText(/Sin diferencia.*0\.00/)).toBeVisible();
});

test("7. exige una observación de 10 a 300 caracteres ante una diferencia", async () => {
  await abrirCaja();
  await conteo().fill("5");
  await observacion().fill("corto");
  await botonCerrar().click();
  await expect(pagina.getByText(/Escribe una observación de 10 a 300/)).toBeVisible();
  const { version } = await consultar();
  for (const texto of ["corto", "a".repeat(301)]) {
    const respuesta = await cerrar(version, "5", texto);
    expect(respuesta.status()).toBe(400);
    expect((await respuesta.json()).errores.observacion).toBeTruthy();
  }
});

test("8. pide confirmación antes de guardar un cierre", async () => {
  const { version } = await consultar();
  await abrirCaja();
  await conteo().fill("0");
  await botonCerrar().click();
  await expect(pagina.getByText(/no se podrá modificar/)).toBeVisible();
  expect((await consultar()).version).toBe(version);
  await pagina.getByRole("button", { name: "Confirmar cierre" }).click();
  await expect(pagina.getByText("Caja cerrada.")).toBeVisible();
});

test("9. dos intentos de la misma caja dejan un cierre y los cobros posteriores pasan a la siguiente", async () => {
  const codigo = await reserva();
  const { version } = await consultar();
  const resultados = await Promise.all([cerrar(version, "30"), cerrar(version, "30")]);
  expect(resultados.map((r) => r.status()).sort()).toEqual([201, 409]);
  await agregarPago(codigo, "saldo", "efectivo", "30");
  expect((await consultar()).efectivoEsperado).toBe(3000);
});

test("concurrencia: un cobro confirmado mientras se guarda el cierre entra en la caja siguiente", async () => {
  const codigo = await reserva();
  const { version } = await consultar();
  const enCurso = await enLaBase(async (db) => {
    await db.query("BEGIN");
    await db.query("LOCK TABLE pago_en_cierre_de_caja IN SHARE MODE");
    const solicitud = cerrar(version, "30");
    try {
      await expect.poll(async () => {
        const { rows } = await db.query<{ esperando: boolean }>(
          `SELECT EXISTS (SELECT 1 FROM pg_locks WHERE relation = 'pago_en_cierre_de_caja'::regclass
                            AND mode = 'RowExclusiveLock' AND NOT granted) AS esperando`,
        );
        return rows[0].esperando;
      }, { timeout: 3500 }).toBe(true);
      await agregarPago(codigo, "saldo", "efectivo", "30");
    } finally {
      await db.query("ROLLBACK");
    }
    return solicitud;
  });
  expect(enCurso.status(), await enCurso.text()).toBe(201);
  expect((await consultar()).efectivoEsperado).toBe(3000);
});

test("10. administra la reapertura y deja que solo el titular corrija conservando el original", async ({ browser }) => {
  const id = await crearCierre("10", "Conteo inicial con diferencia.");
  const ruta = `${todas}/${id}/reaperturas`;
  expect((await recepcion.request.post(ruta, { data: { motivo } })).status()).toBe(403);
  expect((await reabrir(id, " ")).status()).toBe(400);
  await abrirCaja();
  await expect(pagina.getByRole("button", { name: /Corregir cierre/ })).toHaveCount(0);
  const admin = await administracion.newPage();
  try {
    await admin.goto("/administracion/caja");
    const cierre = admin.getByRole("article").filter({ has: admin.getByRole("heading", { name: new RegExp(`^Cierre #${id} ·`) }) });
    await cierre.getByRole("button", { name: "Reabrir caja" }).click();
    await cierre.getByLabel("Motivo de reapertura").fill(motivo);
    await cierre.getByRole("button", { name: "Confirmar reapertura" }).click();
    await expect(cierre.getByText("Pendiente de corrección")).toBeVisible();
    const reapertura = (await consultar()).pendientes[0];
    const ajena = await browser.newContext();
    try {
      await entrarComoRecepcion(await ajena.newPage());
      const datos = { data: { efectivoContado: "0" } };
      expect((await ajena.request.post(`${propia}/reaperturas/${reapertura.id}/correccion`, datos)).status()).toBe(404);
      expect((await administracion.request.post(`${propia}/reaperturas/${reapertura.id}/correccion`, datos)).status()).toBe(403);
    } finally { await ajena.close(); }
    await pagina.reload();
    await pagina.getByRole("button", { name: `Corregir cierre #${id}` }).click();
    await conteo().fill("0");
    await observacion().fill("Conteo corregido después del recuento.");
    await pagina.getByRole("button", { name: "Guardar corrección" }).click();
    await pagina.getByRole("button", { name: "Confirmar corrección" }).click();
    await expect(pagina.getByText("Corrección guardada.")).toBeVisible();
    await expect(cierre.getByRole("heading", { name: "Corrección" })).toBeVisible();
    await expect(cierre.getByText("Cierre original", { exact: false })).toBeVisible();
    await expect(cierre.getByText("Conteo inicial con diferencia.")).toBeVisible();
    await expect(cierre.getByText("Conteo corregido después del recuento.")).toBeVisible();
    await expect(cierre.getByText(motivo, { exact: false })).toBeVisible();
  } finally { await admin.close(); }
});

test("11. administración filtra los cierres por persona y fechas de Lima", async () => {
  const id = await crearCierre();
  const admin = await administracion.newPage();
  try {
    await admin.goto("/administracion/caja");
    const filtros = admin.getByRole("form", { name: "Filtros de cierres" });
    await filtros.getByLabel("Persona").selectOption(String(titular.id));
    await filtros.getByLabel("Desde", { exact: true }).fill(fechaDeLima());
    await filtros.getByLabel("Hasta", { exact: true }).fill(fechaDeLima());
    await filtros.getByRole("button", { name: "Filtrar" }).click();
    await expect(admin.getByRole("article")).toHaveCount(1);
    await expect(admin.getByRole("heading", { name: new RegExp(`Cierre #${id} ·`) })).toBeVisible();
    await filtros.getByLabel("Desde", { exact: true }).fill(fechaDeLima(1));
    await filtros.getByLabel("Hasta", { exact: true }).fill(fechaDeLima(1));
    await filtros.getByRole("button", { name: "Filtrar" }).click();
    await expect(admin.getByText("No hay cierres para estos filtros.")).toBeVisible();
  } finally { await admin.close(); }
});

test("12. registra cierre y corrección como importantes en el historial", async () => {
  const id = await crearCierre();
  const reapertura = await reabrir(id);
  expect(reapertura.status(), await reapertura.text()).toBe(201);
  const { id: reaperturaId } = (await reapertura.json()) as { id: number };
  const correccion = await recepcion.request.post(`${propia}/reaperturas/${reaperturaId}/correccion`, { data: { efectivoContado: "0" } });
  expect(correccion.status(), await correccion.text()).toBe(201);
  const historial = await administracion.request.get(`/api/historial?categoria=CAJA&autor=${titular.id}`);
  expect(historial.status(), await historial.text()).toBe(200);
  const { registros } = await historial.json();
  for (const accion of ["CIERRE_DE_CAJA", "CORRECCION_DE_CAJA"]) {
    const fila = registros.find((r: { accion: string; sujeto: string }) => r.accion === accion && r.sujeto === `Cierre de caja #${id}`);
    expect(fila).toMatchObject({ importante: true, autor: { id: titular.id }, ocurridoEn: expect.any(String) });
    if (accion === "CORRECCION_DE_CAJA") expect(fila.detalle).toContainEqual({ campo: "Motivo de reapertura", antes: null, despues: motivo });
  }
});
