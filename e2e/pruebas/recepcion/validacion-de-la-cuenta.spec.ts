import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { aplicarVentana, canchaDePrueba, reservaParaCheckIn, VENTANA_AMPLIA } from "../../soporte/check-in-de-prueba";
import { prepararElLocal } from "../../soporte/local-de-prueba";
import { campo, datosDeCliente, limpiarReservaDeRecepcion } from "../../soporte/recepcion-de-prueba";
import { entrarComoRecepcion } from "../../soporte/recepcionistas-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";

let recepcion: BrowserContext;
let pagina: Page;
let canchaId: number;
let creadas: string[] = [];
const NO_COINCIDE = "No coincide con el documento de la cuenta. Valida solo con el documento de su titular.";

test.beforeAll(async ({ browser }) => {
  await prepararElLocal(browser);
  const administracion = await browser.newContext();
  await entrarComoAdministrador(await administracion.newPage());
  canchaId = await canchaDePrueba(administracion.request, "Validacion Pruebas");
  await aplicarVentana(administracion.request, VENTANA_AMPLIA);
  await administracion.close();
  recepcion = await browser.newContext();
  await entrarComoRecepcion(await recepcion.newPage());
});

test.beforeEach(async () => { creadas = []; pagina = await recepcion.newPage(); });
test.afterEach(async () => { await pagina?.close(); for (const codigo of creadas) await limpiarReservaDeRecepcion(codigo); });
test.afterAll(async () => { await recepcion?.close(); });

test("al hacer el check-in, recepción valida la cuenta del titular con su documento físico una sola vez", async () => {
  const cliente = datosDeCliente();
  const { codigo } = await reservaParaCheckIn(recepcion.request, canchaId, { cliente, cobro: { monto: "30.00", metodo: "EFECTIVO" } });
  creadas.push(codigo);
  await pagina.goto(`/recepcion/reservas/${codigo}/check-in`);
  await expect(pagina.getByRole("heading", { name: "Cuenta por validar" })).toBeVisible();
  await expect(pagina.getByText(cliente.numeroDocumento)).toHaveCount(0);

  await pagina.getByRole("button", { name: "Validar con el documento" }).click();
  await campo(pagina, "Número de DNI").fill("11111111");
  await campo(pagina, "Fecha de nacimiento").fill(cliente.fechaNacimiento);
  await pagina.getByRole("button", { name: "Validar cuenta" }).click();
  await expect(pagina.getByText(NO_COINCIDE)).toBeVisible();
  await campo(pagina, "Número de DNI").fill(cliente.numeroDocumento);
  await pagina.getByRole("button", { name: "Validar cuenta" }).click();

  await expect(pagina.getByText("Cuenta validada con el documento.")).toBeVisible();
  await pagina.reload();
  await expect(pagina.getByRole("button", { name: /check-in/ })).toBeVisible();
  await expect(pagina.getByRole("heading", { name: "Cuenta por validar" })).toHaveCount(0);
});
