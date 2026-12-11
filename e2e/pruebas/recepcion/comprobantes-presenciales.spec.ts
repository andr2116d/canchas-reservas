import { expect, test, type Page } from "@playwright/test";
import { aplicarVentana, canchaDePrueba, VENTANA_AMPLIA } from "../../soporte/check-in-de-prueba";
import { enLaBase } from "../../soporte/base-de-pruebas";
import { adjuntarFotoDePago, operacionDePrueba } from "../../soporte/evidencia-de-pago";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";
import { fechaDeLima, prepararElLocal } from "../../soporte/local-de-prueba";
import { buscarDocumento, campo, moverParaCheckIn, reservarPorRecepcion, rutaDeReservaEnRecepcion } from "../../soporte/recepcion-de-prueba";
import { entrarComoRecepcion } from "../../soporte/recepcionistas-de-prueba";
import { guardarRegla } from "../../soporte/reglas-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";

async function verificarAncho(pagina: Page) {
  const ancho = await pagina.locator("html").evaluate((raiz) => raiz.scrollWidth);
  expect(ancho).toBeLessThanOrEqual(pagina.viewportSize()!.width);
}

async function configurarElLocal(admin: Page) {
  const local = await guardarRegla(admin.request, "/api/datos-del-local", {
    razonSocial: "Local de pruebas de La Previa", ruc: "20131312955",
    direccion: "Av. América Sur 1234", distrito: "VICTOR_LARCO_HERRERA",
    celular: "987654321", fijo: "", correo: "contacto@example.com",
    horarioDeOficina: { dias: ["LUNES"], abre: "08:00", cierra: "16:00" },
  });
  expect(local.ok(), await local.text()).toBe(true);
  const cancelacion = await guardarRegla(admin.request, "/api/cancelacion/regla", {
    rangos: [{ desdeHoras: "0", porcentaje: "100", ofreceCredito: false }],
  });
  expect(cancelacion.ok(), await cancelacion.text()).toBe(true);
  return canchaDePrueba(admin.request, `Comprobantes ${operacionDePrueba()}`);
}

async function cobrarEnRecepcion(recepcion: Page, { cancha, documento, celular, captura }: {
  cancha: number; documento: string; celular: boolean; captura: string;
}) {
  await recepcion.goto(rutaDeReservaEnRecepcion({
    canchaId: cancha, fecha: fechaDeLima(celular ? 26 : 25), desde: "12:30",
  }));
  await buscarDocumento(recepcion, documento);
  await recepcion.getByRole("button", { name: new RegExp(documento) }).click();
  await expect(recepcion.getByRole("heading", { name: "Confirmar reserva" })).toBeVisible();
  const operacion = operacionDePrueba();
  await campo(recepcion, "Método de pago").selectOption("YAPE");
  await campo(recepcion, "Número de operación").fill(operacion);
  const confirmar = recepcion.getByRole("button", { name: "Confirmar reserva", exact: true });
  await confirmar.click();
  await expect(recepcion.getByText("Sube la captura del comprobante de pago.")).toBeVisible();
  await adjuntarFotoDePago(recepcion, operacion);
  await recepcion.getByText("Factura para una empresa", { exact: true }).click();
  await campo(recepcion, "RUC").fill("20100066603");
  await expect(campo(recepcion, "Razón social")).toHaveValue("EMPRESA DE PRUEBA S.A.C.");
  await expect(campo(recepcion, "Razón social")).not.toBeEditable();
  await expect(campo(recepcion, "Dirección fiscal")).toHaveValue("JR. PIZARRO 123, TRUJILLO");
  await verificarAncho(recepcion);
  await recepcion.evaluate(() => window.scrollTo(0, 0));
  await recepcion.screenshot({ path: captura, fullPage: true });

  await confirmar.click();
  const comprobante = recepcion.getByRole("link", { name: /Abrir PDF para imprimir.*Factura electrónica/ });
  await expect(comprobante).toBeVisible();
  const rutaDelPdf = (await comprobante.getAttribute("href"))!;
  const pdf = await recepcion.request.get(rutaDelPdf);
  expect(pdf.headers()["content-disposition"]).toMatch(/^inline/);
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  const codigo = rutaDelPdf.split("/")[4];

  return { codigo, operacion };
}

async function verificarEnCaja(admin: Page, operacion: string, captura: string) {
  await admin.goto("/administracion/caja");
  await admin.getByRole("tab", { name: "Cierres", exact: true }).press("ArrowRight");
  const fila = admin.getByRole("listitem").filter({ hasText: operacion });
  const foto = fila.getByRole("link", { name: /Ver foto del pago/ });
  await expect(foto).toBeVisible();
  const evidencia = await admin.request.get((await foto.getAttribute("href"))!);
  expect(evidencia.headers()["content-type"]).toContain("image/png");
  await verificarAncho(admin);
  await admin.screenshot({ path: captura, fullPage: true });
  await fila.getByRole("button", { name: "Revisar pago" }).click();
  await admin.getByRole("radio", { name: "Verificado" }).check();
  await admin.getByRole("button", { name: "Guardar revisión" }).click();
  await expect(admin.getByText("Revisión guardada.")).toBeVisible();
  await expect(fila).toHaveCount(0);

}

test("recepción adjunta la foto de Yape, emite la factura, administración verifica y el cliente descarga", async ({ browser, page }, info) => {
  test.setTimeout(60_000);
  const celular = info.project.name.includes("celular");
  await prepararElLocal(browser);
  const contextoAdmin = await browser.newContext({ viewport: page.viewportSize()! });
  const contextoRecepcion = await browser.newContext({ viewport: page.viewportSize()! });
  try {
    const admin = await contextoAdmin.newPage();
    const recepcion = await contextoRecepcion.newPage();
    if (celular) {
      await recepcion.setViewportSize({ width: 320, height: 720 });
      await admin.setViewportSize({ width: 320, height: 720 });
    }
    await entrarComoAdministrador(admin);
    const cancha = await configurarElLocal(admin);
    const jugador = await registrarPorApi(page.request);
    await entrarComoRecepcion(recepcion);
    const { codigo, operacion } = await cobrarEnRecepcion(recepcion, {
      cancha, documento: jugador.numeroDocumento, celular, captura: info.outputPath("cobro-en-recepcion.png"),
    });
    await verificarEnCaja(admin, operacion, info.outputPath("revision-en-caja.png"));
    await page.goto(`/inicio/mis-reservas/${codigo}`);
    const descarga = page.getByRole("link", { name: "Descargar PDF", exact: true });
    await expect(descarga).toBeVisible();
    const propio = await page.request.get((await descarga.getAttribute("href"))!);
    expect((await propio.body()).subarray(0, 5).toString()).toBe("%PDF-");
  } finally {
    await contextoAdmin.close();
    await contextoRecepcion.close();
  }
});

async function sembrarTurnoEnJuego(recepcion: Page, canchaId: number, titularId: number) {
  const mapa = await (await recepcion.request.get("/api/disponibilidad")).json();
  const turnos = (mapa.tipos.find((tipo: { tipo: string }) => tipo.tipo === "FUTBOL_5").turnos as
    { desde: string; hasta: string; inicio: string; precio: string }[]);
  const ahora = Date.parse(mapa.ahora);
  const finDe = (hasta: string) => Date.parse(`${mapa.fecha}T${hasta}:00-05:00`);
  const siguiente = turnos.find((t) => finDe(t.hasta) > ahora);
  expect(siguiente).toBeDefined();
  const primerInicio = new Date(Math.max(finDe("00:00"), Math.min(ahora, Date.parse(siguiente!.inicio)) - 60 * 60_000));
  const { codigo } = await reservarPorRecepcion(recepcion.request, { canchaId, fecha: fechaDeLima(8), desde: "12:30" },
    titularId, { metodo: "EFECTIVO", monto: "60.00" });
  await moverParaCheckIn(codigo, new Date(Date.parse(siguiente!.inicio) - 60 * 60_000));
  await enLaBase(async (db) => {
    await db.query("BEGIN");
    try {
      await db.query(`UPDATE reserva SET inicio = $2, estado = 'en_juego',
        check_in_en = $2, check_in_por_id = creada_por_id WHERE codigo = $1`, [codigo, primerInicio]);
      await db.query(`UPDATE turno_de_reserva SET inicio = $2
        WHERE reserva_id = (SELECT id FROM reserva WHERE codigo = $1)`, [codigo, primerInicio]);
      await db.query("COMMIT");
    } catch (error) {
      await db.query("ROLLBACK");
      throw error;
    }
  });
  return { codigo, fecha: String(mapa.fecha), siguiente: siguiente! };
}

test("recepción continúa la misma reserva en juego y el comprobante del turno nuevo aparece en las tres vistas", async ({ browser, page }, info) => {
  test.setTimeout(65_000);
  await prepararElLocal(browser);
  const admin = await browser.newPage();
  const recepcion = await browser.newPage({ viewport: info.project.name.includes("celular") ? { width: 320, height: 720 } : undefined });
  try {
    await entrarComoAdministrador(admin);
    const cancha = await configurarElLocal(admin);
    await aplicarVentana(admin.request, VENTANA_AMPLIA);
    const { vigente: horario } = await (await admin.request.get("/api/horario")).json();
    const ajuste = await guardarRegla(admin.request, "/api/horario", {
      inicioDeLaNoche: "18:00", dias: horario.dias.map(({ dia }: { dia: string }) => ({ dia, abierto: true, abre: "00:30", cierra: "24:00" })),
    });
    expect(ajuste.ok(), await ajuste.text()).toBe(true);
    const tarifa = await guardarRegla(admin.request, "/api/tarifas/FUTBOL_5", {
      precioDia: "60", precioNoche: "80", duracionDelTurno: "1", ofreceTurnoCorto: true,
    });
    expect(tarifa.ok(), await tarifa.text()).toBe(true);
    const jugador = await registrarPorApi(page.request);
    await entrarComoRecepcion(recepcion);
    const clientes = await recepcion.request.post("/api/recepcion/clientes/buscar", {
      data: { tipoDocumento: "DNI", numeroDocumento: jugador.numeroDocumento },
    });
    expect(clientes.ok(), await clientes.text()).toBe(true);
    const [titular] = await clientes.json();
    const { codigo, fecha, siguiente } = await sembrarTurnoEnJuego(recepcion, cancha, titular.id);
    await recepcion.goto(`/recepcion?fecha=${fecha}`);
    const fila = recepcion.getByRole("listitem").filter({ hasText: codigo });
    await fila.getByRole("link", { name: "Continuar turno" }).click();
    await expect(recepcion.getByText(`${siguiente.desde} a ${siguiente.hasta}`, { exact: true })).toBeVisible();
    await campo(recepcion, "Método de pago").selectOption("EFECTIVO");
    await verificarAncho(recepcion);
    await recepcion.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await recepcion.screenshot({ path: info.outputPath("continuar-turno.png"), fullPage: true });
    await recepcion.getByRole("button", { name: "Registrar pago y continuar" }).click();
    await expect(recepcion.getByText(`Reserva ${codigo} ampliada hasta las ${siguiente.hasta}.`)).toBeVisible();
    await expect(recepcion.getByRole("link", { name: /Abrir PDF para imprimir/ })).toHaveCount(2);
    await page.goto(`/inicio/mis-reservas/${codigo}`);
    const pdfs = page.getByRole("link", { name: "Descargar PDF", exact: true });
    await expect(pdfs).toHaveCount(2);
    const pdf = await page.request.get((await pdfs.last().getAttribute("href"))!);
    expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
    await admin.goto(`/administracion/agenda?fecha=${fecha}`);
    const ampliada = admin.getByRole("listitem").filter({ hasText: codigo });
    await ampliada.getByRole("button", { name: "Comprobantes", exact: true }).click();
    await expect(admin.getByRole("dialog").getByRole("link", { name: /Abrir PDF para imprimir/ })).toHaveCount(2);
  } finally {
    await Promise.all([admin.close(), recepcion.close()]);
  }
});
