import { expect, type Page, test } from "@playwright/test";
import { avisoFlotante } from "../../soporte/aviso-flotante";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";
import { registrarHojaPorApi } from "../../soporte/libro-de-prueba";
import { entrarComoRecepcion } from "../../soporte/recepcionistas-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";
import { guardarRegla } from "../../soporte/reglas-de-prueba";

// Los datos del local son uno para todo el local y sus versiones no se borran: se alterna entre
// dos variantes para provocar un cambio y se asegura la vigente con un guardado idempotente.
const VARIANTE_A = {
  razonSocial: "Inversiones La Previa S.A.C.",
  ruc: "20131312955",
  direccion: "Av. América Sur 1234",
  distrito: "VICTOR_LARCO_HERRERA",
  celular: "987654321",
  fijo: "044123456",
  correo: "contacto@laprevia.pe",
  horarioDeOficina: { dias: ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES"], abre: "08:00", cierra: "16:00" },
};
const VARIANTE_B = { ...VARIANTE_A, razonSocial: "La Previa E.I.R.L.", ruc: "10467793549" };
const DIRECCION_COMPLETA = "Av. América Sur 1234, Víctor Larco Herrera, Trujillo, La Libertad";

async function guardarPorApi(pagina: Page, datos: object) {
  const respuesta = await guardarRegla(pagina.request, "/api/datos-del-local", datos);
  expect(respuesta.status()).toBe(200);
}

/** Cambia a la otra variante y devuelve la que quedó vigente. */
async function cambiarDeVariante(pagina: Page) {
  const { vigente } = (await (await pagina.request.get("/api/datos-del-local")).json()) as { vigente: { ruc: string } | null };
  const nueva = vigente?.ruc === VARIANTE_A.ruc ? VARIANTE_B : VARIANTE_A;
  await guardarPorApi(pagina, nueva);
  return nueva;
}

const campo = (pagina: Page, etiqueta: string) => pagina.getByLabel(new RegExp(`^${etiqueta}`));

test.describe("como administración", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(({ isMobile }) => isMobile, "Los datos del local son uno: los cambia un solo proyecto.");

  test("define los datos del local desde Configuración y quedan vigentes", async ({ page }) => {
    await entrarComoAdministrador(page);
    const secciones = page.getByRole("navigation", { name: "Secciones", exact: true });
    await secciones.getByRole("button", { name: "Configuración", exact: true }).click();
    await secciones.getByRole("link", { name: "Datos del local", exact: true }).click();
    await expect(page).toHaveURL("/administracion/datos-del-local");

    await campo(page, "Razón social").fill(VARIANTE_A.razonSocial);
    await campo(page, "RUC").fill("");
    await campo(page, "RUC").pressSequentially("20a1313-1295 5999");
    await expect(campo(page, "RUC")).toHaveValue(VARIANTE_A.ruc);
    await campo(page, "Dirección").fill(VARIANTE_A.direccion);
    await campo(page, "Distrito").selectOption(VARIANTE_A.distrito);
    await campo(page, "Celular").fill(VARIANTE_A.celular);
    if (await page.getByRole("button", { name: "Agregar teléfono fijo" }).isVisible()) await page.getByRole("button", { name: "Agregar teléfono fijo" }).click();
    await campo(page, "Teléfono fijo").fill(VARIANTE_A.fijo);
    await campo(page, "Correo").fill(VARIANTE_A.correo);
    await page.getByRole("button", { name: "Guardar datos del local" }).click();

    await expect(avisoFlotante(page, /^(Datos del local guardados|No había cambios: los datos del local)/)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/Vigente desde .* por Valeria León Paredes/)).toBeVisible();
    await expect(page.getByRole("region", { name: "Así se verá en la web" })).toContainText(DIRECCION_COMPLETA);
  });

  test("guardar los mismos datos no crea otra versión y un RUC mal escrito no se guarda", async ({ page }) => {
    await entrarComoAdministrador(page);
    await guardarPorApi(page, VARIANTE_A);
    await page.goto("/administracion/datos-del-local");

    await page.getByRole("button", { name: "Guardar datos del local" }).click();
    await expect(avisoFlotante(page, "No había cambios: los datos del local siguen igual.")).toBeVisible();

    await campo(page, "RUC").fill("20131312954");
    await page.getByRole("button", { name: "Guardar datos del local" }).click();
    await expect(page.getByText("El RUC no es válido: revisa sus dígitos.")).toBeVisible();
  });

  test("cada cambio queda en el historial como importante, sin sus valores", async ({ page }) => {
    await entrarComoAdministrador(page);
    await cambiarDeVariante(page);
    await page.goto("/administracion/datos-del-local");

    await page.getByRole("link", { name: "Ver cambios" }).click();

    await expect(page).toHaveURL(/categoria=DATOS_DEL_LOCAL/);
    await expect(page.getByText(/actualizó los datos del local/).first()).toBeVisible();
    // La página anterior queda oculta en el DOM: solo cuenta lo visible del historial.
    await expect(page.getByText(VARIANTE_B.ruc).filter({ visible: true })).toHaveCount(0);
  });

  test("una hoja del Libro de Reclamaciones conserva los datos de su fecha", async ({ page }) => {
    await entrarComoAdministrador(page);
    const deLaHoja = await cambiarDeVariante(page);
    const { numero } = await registrarHojaPorApi(page.request);
    await cambiarDeVariante(page);

    await page.goto(`/administracion/reclamos/${numero}`);

    const proveedor = page.getByRole("region", { name: "Proveedor" });
    await expect(proveedor).toContainText(deLaHoja.ruc);
    await expect(proveedor).toContainText("Son los datos con que se registró la hoja; hoy los del local son otros.");
  });
});

test("la web pública muestra la dirección, los teléfonos, el correo y la identidad del local", async ({ page, browser }) => {
  const administracion = await browser.newPage();
  await entrarComoAdministrador(administracion);
  const { vigente } = (await (await administracion.request.get("/api/datos-del-local")).json()) as { vigente: { razonSocial: string } | null };
  if (!vigente) await guardarPorApi(administracion, VARIANTE_A);
  const { local } = (await (await administracion.request.get("/api/club")).json()) as { local: { razonSocial: string; ruc: string } };
  await administracion.close();

  await page.goto("/");
  await expect(page.getByText(DIRECCION_COMPLETA).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "987 654 321" })).toHaveAttribute("href", "tel:+51987654321");
  await expect(page.getByRole("link", { name: "(044) 123456" })).toHaveAttribute("href", "tel:+5144123456");
  const proveedor = page.getByRole("contentinfo").getByLabel("Quién presta el servicio");
  await expect(proveedor).toContainText(`Razón social${local.razonSocial}`);
  await expect(proveedor).toContainText(`RUC${local.ruc}`);

  await page.goto("/contacto");
  await expect(page.getByRole("link", { name: "contacto@laprevia.pe" }).first()).toHaveAttribute("href", "mailto:contacto@laprevia.pe");
  await expect(page.getByText("Lunes a viernes, de 08:00 a 16:00")).toBeVisible();

  await page.goto("/libro-de-reclamaciones");
  await expect(page.getByText("Atención en horario de oficina")).toBeVisible();
  await expect(page.getByText("Lunes a viernes, de 08:00 a 16:00.")).toBeVisible();

  await page.goto("/legal/terminos");
  await expect(page.getByText(`El servicio lo presta ${local.razonSocial}, con RUC ${local.ruc}`)).toBeVisible();
});

test("recepción y jugador no ven ni definen los datos del local", async ({ page, browser }) => {
  await entrarComoRecepcion(page);
  await page.getByRole("button", { name: "Mi cuenta" }).click();
  await expect(page.getByRole("link", { name: "Datos del local", exact: true })).toHaveCount(0);
  expect((await page.request.put("/api/datos-del-local", { data: VARIANTE_A })).status()).toBe(403);

  const jugador = await browser.newPage();
  await registrarPorApi(jugador.request);
  expect((await jugador.request.get("/api/datos-del-local")).status()).toBe(403);
  await jugador.close();
});
