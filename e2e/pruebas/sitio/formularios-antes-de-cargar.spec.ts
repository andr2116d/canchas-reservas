import { expect, test, type Page } from "@playwright/test";
import { crearAdministradorDePrueba } from "../../soporte/personal-de-prueba";
import { crearPorApi } from "../../soporte/recepcionistas-de-prueba";
import { completarDatosDelAdministrador } from "../../soporte/sesiones-de-prueba";

// Sin JavaScript la página queda como antes de activarse: si un campo se pudiera usar, el
// navegador enviaría el formulario por su cuenta y dejaría lo escrito en la dirección.
// Los paneles llegan en partes que aún no se muestran, pero sus campos ya están en la página.
test.use({ javaScriptEnabled: false });

/** Abre la pantalla y comprueba que todos sus campos con ese nombre esperan deshabilitados. */
async function esperarCamposDeshabilitados(pagina: Page, ruta: string, nombre = "contrasena") {
  await pagina.goto(ruta);
  const campos = pagina.locator(`input[name="${nombre}"]`);
  await expect(campos.first()).toBeAttached();
  for (const campo of await campos.all()) await expect(campo).toBeDisabled();
}

async function entrarConContrasenaTemporal(pagina: Page) {
  const admin = crearAdministradorDePrueba();
  const inicio = await pagina.request.post("/api/sesiones", { data: admin });
  expect(inicio.status()).toBe(200);
}

test("antes de que cargue la página, ningún formulario con contraseña o datos personales se puede enviar", async ({ page }) => {
  // Esta pantalla dibuja su formulario recién al leer el código del enlace, ya activa.
  await page.goto("/restablecer-contrasena");
  await expect(page.locator('input[name="contrasena"]')).toHaveCount(0);
  await esperarCamposDeshabilitados(page, "/recuperar-contrasena", "correo");
  await entrarConContrasenaTemporal(page);
  await esperarCamposDeshabilitados(page, "/completar-datos", "numeroDocumento");
  await completarDatosDelAdministrador(page);
  await esperarCamposDeshabilitados(page, "/cambiar-contrasena");
  const cambio = await page.request.patch("/api/sesiones/contrasena-temporal", { data: { contrasena: "definitiva2026" } });
  expect(cambio.status()).toBe(200);

  await esperarCamposDeshabilitados(page, "/administracion/recepcionistas/nueva");
  await esperarCamposDeshabilitados(page, "/administracion/cuenta");
  const recepcionista = await crearPorApi(page);
  await esperarCamposDeshabilitados(page, `/administracion/recepcionistas/${recepcionista.id}`);
});
