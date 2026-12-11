import { expect, test, type Page } from "@playwright/test";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";
import { correoDe, crearPorApi } from "../../soporte/recepcionistas-de-prueba";
import { cerrarSesion, confirmarMisDatos, entrarComoAdministrador, iniciarSesion } from "../../soporte/sesiones-de-prueba";

async function abrirMiCuenta(pagina: Page) {
  await pagina.getByRole("button", { name: "Mi cuenta", exact: true }).click();
  await pagina.getByRole("link", { name: "Ver mi cuenta" }).click();
}

async function comprobarEncabezado(pagina: Page, titulo: string) {
  const encabezado = pagina.getByRole("heading", { name: titulo, level: 1, exact: true });
  const navegacion = pagina.locator(".barra-del-sitio, .barra-de-vidrio").filter({ visible: true });
  await expect(encabezado).toBeInViewport();
  await expect(navegacion).toBeVisible();
  const [texto, barra] = await Promise.all([encabezado.boundingBox(), navegacion.boundingBox()]);
  expect(texto).not.toBeNull();
  expect(barra).not.toBeNull();
  expect(texto!.y).toBeGreaterThan(barra!.y + barra!.height);
  expect(texto!.x).toBeGreaterThan(0);
  expect(await pagina.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    pagina.viewportSize()!.width,
  );
}

async function saltarAlContenido(pagina: Page) {
  await pagina.getByRole("tab", { name: "Mis datos" }).click();
  await pagina.getByRole("link", { name: "Saltar al contenido" }).focus();
  await pagina.keyboard.press("Enter");
  await expect(pagina).toHaveURL(/\/cuenta#contenido$/);
  await comprobarEncabezado(pagina, "Mi cuenta");
}

test("el pase de reserva oculto conserva su ancho sin cambiar el diseño de Mi cuenta", async ({ page }) => {
  await registrarPorApi(page.request);
  await page.goto("/inicio/reservar/confirmar");
  const pase = page.locator(".pagina-de-la-reserva");
  await expect(page.getByRole("heading", { name: "Tu pase al partido" })).toBeVisible();
  await expect(pase).toHaveCSS("width", `${page.viewportSize()!.width}px`);

  await abrirMiCuenta(page);
  await expect(page).toHaveURL("/inicio/cuenta");
  await page.getByRole("tab", { name: "Actividad" }).click();
  await expect(page.getByRole("heading", { name: "Últimos accesos" })).toBeVisible();
  await expect(pase).toHaveCount(1);
  await expect(pase).toBeHidden();
  await comprobarEncabezado(page, "Mi cuenta");

  await page.goBack();
  await expect(pase).toBeVisible();
  await expect(pase).toHaveCSS("width", `${page.viewportSize()!.width}px`);
  await page.goForward();
  await expect(page.getByRole("tab", { name: "Actividad" })).toHaveAttribute("aria-selected", "true");
  await comprobarEncabezado(page, "Mi cuenta");
});

test("administración conserva el espacio de Mi cuenta al volver desde la agenda", async ({ page }) => {
  await entrarComoAdministrador(page);
  await page.getByRole("link", { name: "Agenda", exact: true }).click();
  await expect(page).toHaveURL("/administracion/agenda");

  await abrirMiCuenta(page);
  await expect(page).toHaveURL("/administracion/cuenta");
  await page.getByRole("tab", { name: "Actividad" }).click();
  await comprobarEncabezado(page, "Mi cuenta");
  await page.goBack();
  await expect(page).toHaveURL("/administracion/agenda");
  await page.goForward();
  await comprobarEncabezado(page, "Mi cuenta");
  await saltarAlContenido(page);
});

test("recepción conserva el espacio de Mi cuenta al volver desde disponibilidad", async ({ page }) => {
  await entrarComoAdministrador(page);
  const recepcionista = await crearPorApi(page);
  await cerrarSesion(page);
  await iniciarSesion(page, correoDe(recepcionista), "temporal2026");
  await confirmarMisDatos(page);
  await page.getByRole("button", { name: "Ahora no" }).click();
  await expect(page).toHaveURL("/recepcion");
  await page.getByRole("link", { name: "Disponibilidad", exact: true }).click();
  await expect(page).toHaveURL("/recepcion/disponibilidad");

  await abrirMiCuenta(page);
  await expect(page).toHaveURL("/recepcion/cuenta");
  await page.getByRole("tab", { name: "Actividad" }).click();
  await comprobarEncabezado(page, "Mi cuenta");
  await page.goBack();
  await expect(page).toHaveURL("/recepcion/disponibilidad");
  await page.goForward();
  await comprobarEncabezado(page, "Mi cuenta");
  await saltarAlContenido(page);
});

test("Canchas vuelve a mostrar el título compartido al cambiar de pestaña con la página desplazada", async ({ page }) => {
  await entrarComoAdministrador(page);
  await page.setViewportSize({ width: 320, height: 540 });
  await page.getByRole("button", { name: "Descartar aviso" }).click();
  await page.getByRole("navigation", { name: "Secciones", exact: true }).getByRole("link", { name: "Canchas", exact: true }).click();
  const pestanas = page.getByRole("navigation", { name: "Secciones de canchas" });
  const mantenimiento = pestanas.getByRole("link", { name: "Mantenimiento" });
  await expect(mantenimiento).toBeVisible();
  await page.evaluate(() => scrollTo(0, 70));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(70);

  await mantenimiento.click();
  await expect(mantenimiento).toHaveAttribute("aria-current", "page");
  // Se mide con la pestaña ya pintada: el formulario de bloqueo (si hay canchas) no ensancha la página.
  const formulario = page.getByRole("heading", { name: "Bloquear canchas" });
  await expect(formulario.or(page.getByText("No hay canchas operativas para bloquear."))).toBeVisible();
  await comprobarEncabezado(page, "Canchas");
});
