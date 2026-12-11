import { readFileSync } from "node:fs";
import { type Browser, type Page, expect, test } from "@playwright/test";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";
import { type CanchasDelLocal, fechaDeLima, prepararElLocal } from "../../soporte/local-de-prueba";
import { separarPorApi } from "../../soporte/reserva-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";
import { guardarRegla } from "../../soporte/reglas-de-prueba";

// La emisión firma de verdad y envía al servicio de pruebas de SUNAT (server/.env con SUNAT_CERTIFICADO).
test.skip(!process.env.SUNAT_CERTIFICADO, "Solo con el certificado de SUNAT en server/.env: sin él, el server no emite comprobantes.");
// SUNAT responde en segundos y la emisión espera entre envíos: más que el tiempo por defecto.
test.setTimeout(120_000);
const DATOS_DEL_LOCAL = {
  razonSocial: "Inversiones La Previa S.A.C.",
  ruc: "20131312955",
  direccion: "Av. América Sur 1234",
  distrito: "VICTOR_LARCO_HERRERA",
  celular: "987654321",
  fijo: "",
  correo: "contacto@laprevia.pe",
  horarioDeOficina: { dias: ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES"], abre: "08:00", cierra: "16:00" },
};

const REGLA = { rangos: [{ desdeHoras: "24", porcentaje: "100", ofreceCredito: true }, { desdeHoras: "0", porcentaje: "0", ofreceCredito: false }] };

let canchas: CanchasDelLocal;
let fecha: string;

test.beforeAll(async ({ browser }, informacion) => {
  canchas = await prepararElLocal(browser);
  const administracion = await browser.newContext();
  await entrarComoAdministrador(await administracion.newPage());
  expect((await guardarRegla(administracion.request, "/api/cancelacion/regla", REGLA)).ok()).toBe(true);
  const { vigente } = (await (await administracion.request.get("/api/datos-del-local")).json()) as { vigente: unknown };
  if (!vigente) expect((await guardarRegla(administracion.request, "/api/datos-del-local", DATOS_DEL_LOCAL)).ok()).toBe(true);
  await administracion.close();
  fecha = fechaDeLima(informacion.project.name.includes("celular") ? 26 : 25);
});

async function pagarUnaReserva(navegador: Browser, desde: string, antesDePagar?: (pagina: Page) => Promise<void>) {
  const contexto = await navegador.newContext();
  await registrarPorApi(contexto.request);
  const codigo = await separarPorApi(contexto.request, { canchaId: canchas["Disp Uno"], fecha, desde });
  const pagina = await contexto.newPage();
  await pagina.goto(`/inicio/mis-reservas/${codigo}`);
  await pagina.getByRole("checkbox", { name: /Acepto la regla de cancelación de esta reserva/ }).check();
  await antesDePagar?.(pagina);
  await pagina.getByRole("button", { name: /Simular pago aprobado/ }).click();
  await expect(pagina.getByRole("heading", { name: "Reserva confirmada" })).toBeVisible();
  return { contexto, pagina };
}

test("al confirmar el pago, la boleta electrónica queda validada por SUNAT y se descarga en PDF", async ({ browser }) => {
  const { contexto, pagina } = await pagarUnaReserva(browser, "10:30");

  const comprobantes = pagina.getByRole("region", { name: "Comprobantes" });
  await expect(comprobantes).toContainText(/Boleta de venta electrónica B001-\d{8}/, { timeout: 60_000 });
  await expect(comprobantes).toContainText("Validado por SUNAT", { timeout: 60_000 });
  const [descarga] = await Promise.all([pagina.waitForEvent("download"), comprobantes.getByRole("link", { name: "Descargar PDF" }).first().click()]);

  expect(descarga.suggestedFilename()).toMatch(/^\d{11}-03-B001-\d+\.pdf$/);
  expect(readFileSync((await descarga.path())!).subarray(0, 5).toString()).toBe("%PDF-");
  await contexto.close();
});

test("con factura para una empresa, la factura electrónica queda validada por SUNAT", async ({ browser }) => {
  const { contexto, pagina } = await pagarUnaReserva(browser, "12:30", async (pagina) => {
    await pagina.getByRole("radio", { name: /Factura para una empresa/ }).check({ force: true });
    await pagina.getByLabel(/^RUC/).fill("20100047218");
    await expect(pagina.getByText("Este RUC figura como BAJA DEFINITIVA en SUNAT y no puede recibir facturas.")).toBeVisible();
    await pagina.getByLabel(/^RUC/).fill("20131312955");
    await expect(pagina.getByLabel(/^Razón social/)).toHaveValue("DEPORTES DEL NORTE S.A.C.");
    await expect(pagina.getByLabel(/^Razón social/)).not.toBeEditable();
    await expect(pagina.getByLabel(/^Dirección fiscal/)).toHaveValue("AV. LARCO 450, TRUJILLO");
    await expect(pagina.getByRole("checkbox", { name: /corregir/i })).toHaveCount(0);
  });

  const comprobantes = pagina.getByRole("region", { name: "Comprobantes" });
  await expect(comprobantes).toContainText(/Factura electrónica F001-\d{8}/, { timeout: 60_000 });
  await expect(comprobantes).toContainText("Validado por SUNAT", { timeout: 60_000 });
  await contexto.close();
});
