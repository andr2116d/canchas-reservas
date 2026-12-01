import { expect, test, type Page } from "@playwright/test";
import { crearAdministradorDePrueba } from "../../soporte/personal-de-prueba";
import { crearPorApi } from "../../soporte/recepcionistas-de-prueba";
import { completarDatosDelAdministrador } from "../../soporte/sesiones-de-prueba";

// Sin JavaScript la página queda como antes de activarse: si un campo de contraseña se pudiera
// usar, el navegador enviaría el formulario por su cuenta y dejaría la contraseña en la dirección.
// Los paneles llegan en partes que aún no se muestran, pero sus campos ya están en la página.
test.use({ javaScriptEnabled: false });

async function esperarContrasenasDeshabilitadas(pagina: Page, ruta: string) {
  await pagina.goto(ruta);
  const contrasenas = pagina.locator('input[name="contrasena"]');
  await expect(contrasenas.first()).toBeAttached();
  for (const campo of await contrasenas.all()) await expect(campo).toBeDisabled();
}

async function entrarConContrasenaTemporal(pagina: Page) {
  const admin = crearAdministradorDePrueba();
  const inicio = await pagina.request.post("/api/sesiones", { data: admin });
  expect(inicio.status()).toBe(200);
  await completarDatosDelAdministrador(pagina);
}

test("antes de que cargue la página, ningún formulario con contraseña se puede enviar", async ({ page }) => {
  // Esta pantalla dibuja su formulario recién al leer el código del enlace, ya activa.
  await page.goto("/restablecer-contrasena");
  await expect(page.locator('input[name="contrasena"]')).toHaveCount(0);
  await entrarConContrasenaTemporal(page);
  await esperarContrasenasDeshabilitadas(page, "/cambiar-contrasena");
  const cambio = await page.request.patch("/api/sesiones/contrasena-temporal", { data: { contrasena: "definitiva2026" } });
  expect(cambio.status()).toBe(200);

  await esperarContrasenasDeshabilitadas(page, "/administracion/recepcionistas/nueva");
  await esperarContrasenasDeshabilitadas(page, "/administracion/cuenta");
  const recepcionista = await crearPorApi(page);
  await esperarContrasenasDeshabilitadas(page, `/administracion/recepcionistas/${recepcionista.id}`);
});
