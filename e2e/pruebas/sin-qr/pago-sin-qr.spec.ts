import { expect, type Page, test } from "@playwright/test";
import { avisoFlotante } from "../../soporte/aviso-flotante";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";
import { type CanchasDelLocal, fechaDeLima, prepararElLocal } from "../../soporte/local-de-prueba";
import { guardarRegla } from "../../soporte/reglas-de-prueba";
import { separarPorApi } from "../../soporte/reserva-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";

const REGLA = {
  rangos: [
    { desdeHoras: "24", porcentaje: "100", ofreceCredito: true },
    { desdeHoras: "0", porcentaje: "0", ofreceCredito: false },
  ],
};

let canchas: CanchasDelLocal;
let fecha: string;

test.beforeAll(async ({ browser }, informacion) => {
  canchas = await prepararElLocal(browser);
  const administracion = await browser.newContext();
  await entrarComoAdministrador(await administracion.newPage());
  expect((await guardarRegla(administracion.request, "/api/cancelacion/regla", REGLA)).ok()).toBe(true);
  await administracion.close();
  fecha = fechaDeLima(informacion.project.name.includes("celular") ? 27 : 26);
});

async function sinDesborde(pagina: Page) {
  const desborde = await pagina.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(desborde).toBeLessThanOrEqual(0);
}

test("páginas públicas, pie y textos legales reflejan pago solo con tarjeta y Yape y QR pronto", async ({ page }) => {
  await page.goto("/precios");
  await expect(page.getByRole("region", { name: "Cómo se cobra" })).toContainText("2 partes");
  await expect(page.getByRole("region", { name: "Cómo se cobra" })).toContainText("Pronto también podrás pagar con QR.");
  await expect(page.getByRole("region", { name: "Cómo se cobra" })).not.toContainText(/3 partes|S\/ 6 a S\/ 500/);
  await expect(page.getByRole("contentinfo").getByRole("img", { name: "QR" })).toHaveCount(0);
  await sinDesborde(page);

  await page.goto("/preguntas");
  await expect(page.getByRole("region", { name: "Pagar" })).toContainText("hasta 2 partes entre tarjeta y Yape");
  await expect(page.getByRole("region", { name: "Pagar" })).toContainText("con tarjeta o Yape (pronto también con QR)");
  await sinDesborde(page);

  await page.goto("/legal/terminos");
  await expect(page.getByText(/en hasta 2 partes con tarjeta o Yape \(pronto también con QR\)/)).toBeVisible();
  await expect(page.getByText(/3 partes|Lo pagado con QR/)).toHaveCount(0);
  await sinDesborde(page);

  await page.goto("/legal/cancelaciones");
  await expect(page.getByRole("heading", { name: "¿Y si pagué con QR?" })).toHaveCount(0);
  await sinDesborde(page);
});

test("confirmar y pagar sin QR ofrece solo tarjeta y Yape en hasta 2 partes y rechaza BILLETERA", async ({ browser }) => {
  const contexto = await browser.newContext();
  const pagina = await contexto.newPage();
  await registrarPorApi(pagina.request);

  await pagina.goto(`/inicio/reservar/confirmar?cancha=${canchas["Disp Uno"]}&fecha=${fecha}&desde=11:30`);
  await expect(pagina.getByRole("region", { name: "Precio final, con IGV" })).toContainText("con tarjeta o Yape. Todavía no se cobra nada.");
  await expect(pagina.getByRole("region", { name: "Precio final, con IGV" })).not.toContainText("QR");

  const codigo = await separarPorApi(pagina.request, { canchaId: canchas["Disp Uno"], fecha, desde: "11:30" });
  const rechazoQr = await pagina.request.post(`/api/reservas/${codigo}/pago`, {
    data: {
      objetivo: "ADELANTO",
      medio: "BILLETERA",
      monto: "30",
      token: "",
      aceptaCondiciones: true,
      versionDeCondiciones: "2026-12-11-2",
    },
  });
  expect(rechazoQr.status()).toBe(400);

  await pagina.goto(`/inicio/mis-reservas/${codigo}`);
  await expect(pagina.getByText("Hasta 2 medios, cobrados juntos con un solo botón.")).toBeVisible();
  await expect(pagina.getByRole("checkbox", { name: "QR" })).toHaveCount(0);
  await sinDesborde(pagina);

  await pagina.getByRole("checkbox", { name: "Yape" }).check({ force: true });
  await expect(pagina.getByRole("radio", { name: /Adelanto/ })).toHaveAccessibleDescription("Los S/ 30.00 restantes se pagan solo en caja al llegar.");
  await expect(pagina.getByRole("radio", { name: /Total/ })).toHaveAccessibleDescription("No pagas nada en caja al llegar.");
  await pagina.getByLabel("Con Yape").fill("31");
  await expect(pagina.getByLabel("Con Yape")).not.toHaveValue("31");
  await pagina.getByLabel("Con Yape").fill("30");
  await expect(pagina.getByRole("checkbox", { name: /Tarjeta/ })).not.toBeChecked();
  await expect(pagina.getByRole("checkbox", { name: "Yape" })).toBeChecked();
  await pagina.getByRole("checkbox", { name: /Tarjeta/ }).check({ force: true });
  await pagina.getByLabel("Con tarjeta").fill("30");
  await expect(pagina.getByRole("checkbox", { name: "Yape" })).not.toBeChecked();
  await expect(pagina.getByRole("checkbox", { name: /Tarjeta/ })).toBeChecked();
  await pagina.getByRole("checkbox", { name: "Yape" }).check({ force: true });
  await pagina.getByLabel("Con Yape").fill("10");
  await expect(pagina.getByLabel("Con tarjeta")).toHaveValue("20.00");
  await pagina.getByRole("checkbox", { name: /Acepto la regla de cancelación/ }).check();
  await pagina.getByRole("button", { name: /Simular pago aprobado/ }).click();

  await expect(avisoFlotante(pagina, "Pago recibido: tu reserva está confirmada.")).toBeVisible();
  await expect(pagina.getByRole("heading", { name: "Reserva confirmada" })).toBeVisible();
  await contexto.close();
});
