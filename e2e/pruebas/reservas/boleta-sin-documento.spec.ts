import { expect, test } from "@playwright/test";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";
import { type CanchasDelLocal, fechaDeLima, prepararElLocal } from "../../soporte/local-de-prueba";
import { separarPorApi } from "../../soporte/reserva-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";
import { guardarRegla } from "../../soporte/reglas-de-prueba";

let canchas: CanchasDelLocal;

test.beforeAll(async ({ browser }) => {
  canchas = await prepararElLocal(browser);
  const administracion = await browser.newContext();
  try {
    await entrarComoAdministrador(await administracion.newPage());
    const guardado = await guardarRegla(administracion.request, "/api/cancelacion/regla", {
      rangos: [{ desdeHoras: "24", porcentaje: "100", ofreceCredito: true }, { desdeHoras: "0", porcentaje: "0", ofreceCredito: false }],
    });
    expect(guardado.ok(), await guardado.text()).toBe(true);
  } finally {
    await administracion.close();
  }
});

test("una cuenta puede elegir una boleta sin documento y confirmar el pago", async ({ page }, informacion) => {
  const esCelular = informacion.project.name.includes("celular");
  await registrarPorApi(page.request);
  const codigo = await separarPorApi(page.request, {
    canchaId: canchas["Disp Uno"],
    fecha: fechaDeLima(esCelular ? 28 : 27),
    desde: "10:30",
  });
  if (esCelular) await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(`/inicio/mis-reservas/${codigo}`);

  const comprobante = page.getByRole("group", { name: "Comprobante" });
  const aMiNombre = comprobante.getByRole("radio", { name: /Boleta a mi nombre/ });
  const sinDocumento = comprobante.getByRole("radio", { name: /Boleta sin documento/ });
  await expect(aMiNombre).toBeChecked();
  await comprobante.getByText("Boleta sin documento", { exact: true }).click();
  await expect(sinDocumento).toBeChecked();
  await expect(comprobante.getByRole("radio", { name: /Factura para una empresa/ })).toBeEnabled();
  expect(await page.locator("html").evaluate((raiz) => raiz.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await comprobante.screenshot({ path: informacion.outputPath("comprobante.png") });

  await page.getByRole("checkbox", { name: /Acepto la regla de cancelación/ }).check();
  const solicitud = page.waitForRequest((pedido) => pedido.method() === "POST" && pedido.url().endsWith(`/${codigo}/pago`));
  await page.getByRole("button", { name: /Simular pago aprobado/ }).click();
  const cuerpo = (await solicitud).postDataJSON();
  expect(cuerpo).toMatchObject({ boletaSinDocumento: true, monto: "30.00" });
  expect(cuerpo).not.toHaveProperty("factura");
  await expect(page.getByRole("heading", { name: "Reserva confirmada" })).toBeVisible();
});
