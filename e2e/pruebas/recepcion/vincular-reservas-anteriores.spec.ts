import { expect, test } from "@playwright/test";
import { llenarRegistro } from "../../soporte/jugador-de-prueba";
import { fechaDeLima, prepararElLocal } from "../../soporte/local-de-prueba";
import { altaPorRecepcion, datosDeCliente, reservarPorRecepcion } from "../../soporte/recepcion-de-prueba";
import { guardarRegla } from "../../soporte/reglas-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";
import { entrarComoRecepcion } from "../../soporte/recepcionistas-de-prueba";
import { correosRecibidos } from "../../soporte/recuperacion-de-prueba";

test("ofrece recuperar el historial al registrarse y comprueba el correo de la ficha con autorización presencial", async ({ browser, page }, prueba) => {
  test.setTimeout(90_000);
  const canchas = await prepararElLocal(browser);
  const administrador = await browser.newContext();
  await entrarComoAdministrador(await administrador.newPage());
  expect((await guardarRegla(administrador.request, "/api/cancelacion/regla", { rangos: [
    { desdeHoras: "24", porcentaje: "100", ofreceCredito: true },
    { desdeHoras: "0", porcentaje: "0", ofreceCredito: false },
  ] })).ok()).toBe(true);
  await administrador.close();
  const mostrador = await browser.newContext();
  const paginaDeRecepcion = await mostrador.newPage();
  await entrarComoRecepcion(paginaDeRecepcion);
  const datos = datosDeCliente();
  const alta = await altaPorRecepcion(mostrador.request, datos);
  const fecha = fechaDeLima(prueba.project.name.includes("celular") ? 24 : 23);
  const reserva = await reservarPorRecepcion(mostrador.request, {
    canchaId: canchas["Disp Uno"], fecha, desde: "18:30",
  }, alta.cliente.id, { monto: "40.00", metodo: "EFECTIVO" });

  await page.goto("/registro");
  await llenarRegistro(page, { ...datos, contrasena: "pichanga10" });
  await page.getByRole("checkbox", { name: /acepto los términos/i }).check();
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect(page).toHaveURL("/inicio");
  const invitacion = page.getByRole("link", { name: "Vincular reservas anteriores" });
  await expect(invitacion).toBeVisible();
  await page.getByRole("button", { name: "Ahora no" }).click();
  await expect(invitacion).toHaveCount(0);
  expect((await page.request.get(`/api/reservas/${reserva.codigo}`)).status()).toBe(404);

  await page.goto("/inicio/mis-reservas");
  await page.getByRole("link", { name: "Vincular reservas anteriores" }).click();
  await page.getByRole("button", { name: "Generar clave para recepción" }).click();
  const clave = page.locator("output");
  await expect(clave).toHaveText(/^[A-F0-9]{16}$/);
  await page.screenshot({ path: prueba.outputPath("cliente-en-vinculacion.png") });

  await paginaDeRecepcion.goto("/recepcion");
  await paginaDeRecepcion.getByRole("link", { name: "Vincular reservas anteriores" }).click();
  await paginaDeRecepcion.getByLabel("Clave de Mis reservas").fill((await clave.textContent()) ?? "");
  await paginaDeRecepcion.getByLabel("Número del documento físico").fill(datos.numeroDocumento);
  await paginaDeRecepcion.getByLabel("Cómo completar la vinculación").selectOption("AMBOS");
  await paginaDeRecepcion.getByRole("checkbox", { name: /comparé el documento físico/i }).check();
  await paginaDeRecepcion.getByRole("button", { name: "Confirmar solicitud" }).click();
  await expect(paginaDeRecepcion.getByText("Verificación autorizada en Mis reservas.", { exact: true })).toBeVisible();
  await paginaDeRecepcion.screenshot({ path: prueba.outputPath("recepcion-en-vinculacion.png") });

  await page.getByRole("button", { name: "Actualizar estado" }).click();
  await page.getByRole("button", { name: "Usar correo de respaldo" }).click();
  await page.getByLabel("Correo de la reserva").fill(datos.correo);
  await page.getByRole("button", { name: "Enviar por correo" }).click();
  const [correo] = await correosRecibidos(page.request, datos.correo);
  expect(correo.asunto).toBe("Código para vincular reservas");
  await page.reload();
  await page.getByLabel("Código de seis dígitos").fill(/\b[0-9]{6}\b/.exec(correo.texto)?.[0] ?? "");
  await page.getByRole("button", { name: "Vincular reservas", exact: true }).click();
  await page.getByRole("link", { name: "Ver mis reservas" }).click();
  await expect(page.locator(`a[href="/inicio/mis-reservas/${reserva.codigo}"]`)).toBeVisible();
  await mostrador.close();
});
