import { expect, test } from "@playwright/test";
import { correoDe, crearPorApi } from "../../soporte/recepcionistas-de-prueba";
import { MENSAJE_DEL_PEDIDO } from "../../soporte/recuperacion-de-prueba";
import { cerrarSesion, confirmarMisDatos, entrarComoAdministrador, iniciarSesion } from "../../soporte/sesiones-de-prueba";

test("10, 11 y 12. la recepcionista no recibe correo: administración recibe el aviso y le restablece la contraseña en persona", async ({ page }) => {
  const administrador = await entrarComoAdministrador(page);
  const recepcionista = await crearPorApi(page);
  const apellido = recepcionista.apellidos.split(" ")[0];
  await cerrarSesion(page);

  // 10. Escribe su correo institucional: ve el mismo mensaje que cualquiera.
  await page.goto("/recuperar-contrasena");
  await page.getByLabel("Correo").fill(correoDe(recepcionista));
  await page.getByRole("button", { name: "Enviar enlace" }).click();
  await expect(page.getByRole("status")).toHaveText(MENSAJE_DEL_PEDIDO);

  // A administración le llega el aviso en la campana, con el nombre de quien lo pidió.
  await iniciarSesion(page, administrador.correo, administrador.contrasena);
  await expect(page).toHaveURL("/cambiar-contrasena", { timeout: 20_000 });
  await page.getByRole("button", { name: "Ahora no" }).click();
  await expect(page).toHaveURL("/administracion", { timeout: 20_000 });
  await page.getByRole("button", { name: /^Avisos, \d+ sin leer/ }).click({ timeout: 10_000 });
  const aviso = page.getByRole("link", { name: new RegExp(`Rosa ${apellido} pidió restablecer su contraseña`) });
  await expect(aviso).toBeVisible();
  const correos = await page.request.get(`http://localhost:8025/api/v1/search?query=${encodeURIComponent(`to:"${correoDe(recepcionista)}"`)}`);
  expect(((await correos.json()) as { messages: unknown[] }).messages).toHaveLength(0);

  // 11. Desde el aviso abre su ficha y usa «Restablecer contraseña», que ya existía.
  await aviso.click();
  await expect(page).toHaveURL(`/administracion/recepcionistas/${recepcionista.id}`);
  await page.getByRole("button", { name: "Generar contraseña" }).click();
  const temporal = await page.getByLabel(/^Contraseña temporal/).inputValue();
  await page.getByRole("button", { name: "Restablecer contraseña" }).click();
  await expect(page.getByText(temporal)).toBeVisible();

  // 12. El pedido y el restablecimiento quedan en el historial de la cuenta.
  const historial = page.getByRole("region", { name: "Historial" }).getByRole("listitem");
  await expect(historial).toHaveText([/Restablecimiento de contraseña/, /Pidió restablecer su contraseña/, /Alta de la cuenta/]);

  // Ella entra con la temporal y debe cambiarla.
  await cerrarSesion(page);
  await iniciarSesion(page, correoDe(recepcionista), temporal);
  await confirmarMisDatos(page);
  await expect(page).toHaveURL("/cambiar-contrasena");
});
