import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";
import { fechaDeLima } from "../../soporte/local-de-prueba";
import { entrarComoRecepcion } from "../../soporte/recepcionistas-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";
import { prepararDashboard } from "./datos-del-dashboard";

test.describe.configure({ mode: "default" });

const api = "/api/administracion/reportes/dashboard";
let administracion: BrowserContext;
let recepcion: BrowserContext;
let jugador: BrowserContext;
let reservas: Awaited<ReturnType<typeof prepararDashboard>>;
let pagina: Page;

interface Reporte {
  periodo: string;
  desde: string;
  hasta: string;
  totales: Record<string, number>;
  detalle: { indicador: string; reservas: { codigo: string; aporte: number }[] } | null;
}

test.beforeAll(async ({ browser }) => {
  administracion = await browser.newContext();
  recepcion = await browser.newContext();
  jugador = await browser.newContext();
  await registrarPorApi(jugador.request);
  await entrarComoAdministrador(await administracion.newPage());
  const titular = await entrarComoRecepcion(await recepcion.newPage());
  reservas = await prepararDashboard(administracion.request, titular.id);
});

test.beforeEach(async () => { pagina = await administracion.newPage(); });
test.afterEach(async () => { await pagina?.close(); });
test.afterAll(async () => {
  await Promise.all([administracion?.close(), recepcion?.close(), jugador?.close()]);
});

async function reporte(consulta = ""): Promise<Reporte> {
  const respuesta = await administracion.request.get(api + consulta);
  expect(respuesta.status(), await respuesta.text()).toBe(200);
  return respuesta.json() as Promise<Reporte>;
}

async function aportes(indicador: string) {
  const { totales, detalle } = await reporte(`?indicador=${indicador}`);
  expect(detalle?.indicador).toBe(indicador);
  const filas = detalle?.reservas ?? [];
  expect(filas.reduce((suma, fila) => suma + fila.aporte, 0)).toBe(totales[indicador]);
  return new Map(filas.map(({ codigo, aporte }) => [codigo, aporte]));
}

const codigo = (clave: Parameters<Awaited<ReturnType<typeof prepararDashboard>>["get"]>[0]) =>
  reservas.get(clave)!.codigo;

test("1. administración ve el dashboard y los otros roles reciben 403", async () => {
  await pagina.goto("/administracion");
  await expect(pagina.getByRole("heading", { name: "Indicadores del local" })).toBeVisible();
  for (const contexto of [recepcion, jugador]) {
    expect((await contexto.request.get(api)).status()).toBe(403);
    const vista = await contexto.newPage();
    try {
      await vista.goto("/administracion");
      await expect(vista).toHaveURL(/\/acceso-no-autorizado/);
    } finally { await vista.close(); }
  }
});

test("2. elige hoy, semana calendario o mes en Lima", async () => {
  await pagina.goto("/administracion");
  const periodos = pagina.getByRole("navigation", { name: "Período del dashboard" });
  await expect(periodos.getByRole("link", { name: "Hoy" })).toHaveAttribute("aria-current", "page");
  const hoy = fechaDeLima();
  expect(await reporte()).toMatchObject({ desde: hoy, hasta: hoy, periodo: "hoy" });
  await periodos.getByRole("link", { name: "Semana" }).click();
  await expect(periodos.getByRole("link", { name: "Semana" })).toHaveAttribute("aria-current", "page");
  const semana = await reporte("?periodo=semana");
  expect(new Date(`${semana.desde}T00:00:00Z`).getUTCDay()).toBe(1);
  expect(new Date(`${semana.hasta}T00:00:00Z`).getUTCDay()).toBe(0);
  expect(semana.desde <= hoy && hoy <= semana.hasta).toBe(true);
  await periodos.getByRole("link", { name: "Mes" }).click();
  await expect(periodos.getByRole("link", { name: "Mes" })).toHaveAttribute("aria-current", "page");
  const mes = await reporte("?periodo=mes");
  expect(mes.desde).toBe(`${hoy.slice(0, 7)}-01`);
  expect(mes.hasta.slice(0, 7)).toBe(hoy.slice(0, 7));
  expect((await administracion.request.get(`${api}?periodo=ayer`)).status()).toBe(400);
});

test("conserva un mes elegido de otro año al abrir y cerrar el detalle", async () => {
  await pagina.goto("/administracion?periodo=mes");
  const fecha = pagina.getByLabel("Fecha del mes");
  await expect(fecha).toHaveValue(fechaDeLima());
  await fecha.fill("2024-02-15");
  await pagina.getByRole("button", { name: "Aplicar mes" }).click();
  await expect(pagina.getByText("01/02/2024 al 29/02/2024 · Lima")).toBeVisible();
  await pagina.getByRole("link", { name: "Ver reservas de turnos programados" }).click();
  await expect(fecha).toHaveValue("2024-02-01");
  await expect(pagina.getByRole("heading", { name: "Detalle de turnos programados" })).toBeVisible();
  await pagina.getByRole("link", { name: "Cerrar detalle" }).click();
  await expect(fecha).toHaveValue("2024-02-01");
  await expect(pagina.getByRole("heading", { name: "Detalle de turnos programados" })).toHaveCount(0);
  expect(await reporte("?periodo=mes&mes=2024-02")).toMatchObject({ desde: "2024-02-01", hasta: "2024-02-29" });
  expect((await administracion.request.get(`${api}?periodo=mes&mes=2024-13`)).status()).toBe(400);
});

test("limita el calendario a hoy en Lima y rechaza meses futuros en la API", async () => {
  await pagina.goto("/administracion?periodo=mes");
  const fecha = pagina.getByLabel("Fecha del mes");
  const hoy = fechaDeLima();
  const [anio, mes] = hoy.split("-").map(Number);
  const siguiente = new Date(Date.UTC(anio, mes, 1)).toISOString().slice(0, 7);
  await expect(fecha).toHaveAttribute("max", hoy);
  await fecha.fill(fechaDeLima(1));
  await expect(pagina.getByRole("button", { name: "Aplicar mes" })).toBeDisabled();
  await expect(pagina.getByText("Elige hoy o una fecha anterior.", { exact: true })).toBeVisible();
  const respuesta = await administracion.request.get(`${api}?periodo=mes&mes=${siguiente}`);
  expect(respuesta.status()).toBe(400);
  expect((await respuesta.json()).errores.mes).toBe("Elige el mes actual o uno anterior.");
  await pagina.goto(`/administracion?periodo=mes&mes=${siguiente}`);
  await expect(fecha).toHaveValue(hoy);
});

test("3. los turnos programados tienen los estados y la fecha del turno indicados", async () => {
  const filas = await aportes("turnos-programados");
  for (const clave of ["pendiente", "validacion", "confirmada", "enJuego", "finalizada", "ausente"] as const)
    expect(filas.get(codigo(clave))).toBe(1);
  for (const clave of ["cliente", "local", "expirada", "otroDia"] as const)
    expect(filas.has(codigo(clave))).toBe(false);
});

test("4. las horas vendidas suman la duración de las reservas de los estados indicados", async () => {
  const filas = await aportes("horas-vendidas");
  for (const clave of ["confirmada", "enJuego", "finalizada", "ausente"] as const)
    expect(filas.get(codigo(clave))).toBe(60);
  for (const clave of ["pendiente", "validacion", "cliente", "local", "expirada", "otroDia"] as const)
    expect(filas.has(codigo(clave))).toBe(false);
});

test("5. separa cancelaciones por motivo y muestra expiradas aparte", async () => {
  for (const [indicador, clave, excluida] of [
    ["cancelados-cliente", "cliente", "expirada"],
    ["cancelados-local", "local", "expirada"],
    ["turnos-expirados", "expirada", "local"],
  ] as const) {
    const filas = await aportes(indicador);
    expect(filas.get(codigo(clave))).toBe(1);
    expect(filas.has(codigo(excluida))).toBe(false);
  }
});

test("6. proyecta el precio guardado de confirmadas, en juego y finalizadas", async () => {
  const filas = await aportes("ingreso-proyectado");
  for (const clave of ["confirmada", "enJuego", "finalizada"] as const)
    expect(filas.get(codigo(clave))).toBe(6000);
  for (const clave of ["pendiente", "validacion", "ausente", "cliente", "local", "expirada", "otroDia"] as const)
    expect(filas.has(codigo(clave))).toBe(false);
});

test("7. calcula el neto por fecha de movimiento y excluye créditos y devoluciones pendientes", async () => {
  const filas = await aportes("ingreso-cobrado");
  expect(filas.get(codigo("confirmada"))).toBe(6000);
  expect(filas.get(codigo("ausente"))).toBe(3000);
  expect(filas.get(codigo("otroDia"))).toBe(3000);
  expect(filas.get(codigo("cliente"))).toBe(2000);
  expect(filas.has(codigo("local"))).toBe(false);
  expect(filas.has(codigo("finalizada"))).toBe(false);
});

test("8. saldo por cobrar es la diferencia exacta, con aportes negativos", async () => {
  const { totales } = await reporte();
  expect(totales["saldo-por-cobrar"]).toBe(totales["ingreso-proyectado"] - totales["ingreso-cobrado"]);
  expect((await aportes("saldo-por-cobrar")).get(codigo("otroDia"))).toBe(-3000);
});

test("9. muestra los cargos de material aparte", async () => {
  expect((await aportes("cargos-material")).get(codigo("finalizada"))).toBe(1250);
  expect((await aportes("ingreso-proyectado")).get(codigo("finalizada"))).toBe(6000);
  expect((await aportes("ingreso-cobrado")).has(codigo("finalizada"))).toBe(false);
});

test("10. cada indicador explica el cálculo y permite abrir las reservas", async ({}, testInfo) => {
  await pagina.goto("/administracion");
  const panel = pagina.getByRole("region", { name: "Indicadores del local" });
  const tarjetas = panel.getByRole("article");
  await expect(tarjetas).toHaveCount(9);
  for (const tarjeta of await tarjetas.all()) {
    await expect(tarjeta.locator("p").last()).toHaveText(/\S/);
    await expect(tarjeta.getByRole("link", { name: /^Ver reservas de / })).toBeVisible();
    await expect(tarjeta.getByRole("button", { name: "Ver reservas" })).toHaveCount(0);
  }
  await pagina.screenshot({ path: testInfo.outputPath("dashboard-con-datos.png"), fullPage: true });
  await panel.getByRole("link", { name: "Ver reservas de ingreso cobrado" }).click();
  const detalle = pagina.getByRole("list", { name: "Reservas del indicador" });
  await expect(detalle.getByText(codigo("otroDia"), { exact: false })).toBeVisible();
  await pagina.getByRole("link", { name: "Cerrar detalle" }).click();
  await expect(detalle).toHaveCount(0);
});

test("11. muestra importes en soles con céntimos e IGV y concilia el cobro con caja", async () => {
  await pagina.goto("/administracion?indicador=cargos-material");
  await expect(pagina.getByText("Importes en soles con IGV incluido.")).toBeVisible();
  const detalle = pagina.getByRole("list", { name: "Reservas del indicador" });
  const fila = detalle.getByRole("listitem").filter({ hasText: codigo("finalizada") });
  await expect(fila.getByText("S/ 12.50")).toBeVisible();
  const caja = await recepcion.request.get("/api/recepcion/caja");
  expect(caja.status(), await caja.text()).toBe(200);
  expect((await caja.json()).filas).toContainEqual({
    concepto: "MATERIAL", metodo: "EFECTIVO", cobrado: 1250, devuelto: 0, neto: 1250,
  });
});
