import { expect, type Page, test } from "@playwright/test";
import { abrirEnConfiguracion, entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";
import { avisoFlotante } from "../../soporte/aviso-flotante";
import { guardarRegla } from "../../soporte/reglas-de-prueba";

// El adelanto es uno solo para el local: solo este archivo lo guarda, en orden y en un solo proyecto.
test.describe.configure({ mode: "serial" });

async function abrirTarifas(pagina: Page) {
  await entrarComoAdministrador(pagina);
  await abrirEnConfiguracion(pagina, "Reglas de reserva");
  await expect(pagina).toHaveURL("/administracion/reglas-de-reserva");
  await pagina.getByRole("tab", { name: "Tarifas" }).click();
}

const tarjeta = (pagina: Page) => pagina.getByRole("region", { name: "Adelanto mínimo" });
const porcentaje = (pagina: Page) => tarjeta(pagina).getByLabel(/^Porcentaje del precio/);

test.describe("en escritorio", () => {
  test.skip(({ isMobile }) => isMobile, "El adelanto es único: lo guarda un solo proyecto.");

  test("administración define el adelanto mínimo y queda en el historial", async ({ page }) => {
    await abrirTarifas(page);
    const nuevo = (await porcentaje(page).inputValue()) === "45" ? "35" : "45";

    await porcentaje(page).fill(nuevo);
    await expect(tarjeta(page).getByText("En un turno de S/ 100").locator("..")).toContainText(`S/ ${nuevo} al separar`);
    await tarjeta(page).getByRole("button", { name: "Guardar adelanto" }).click();

    await expect(avisoFlotante(page, "Adelanto guardado. Rige para las reservas nuevas; las ya hechas no cambian.")).toBeVisible();
    await page.reload();
    await page.getByRole("tab", { name: "Tarifas" }).click();
    await expect(porcentaje(page)).toHaveValue(nuevo);
    await expect(tarjeta(page).getByText(/Vigente desde .* por Valeria León Paredes/)).toBeVisible();
    await page.goto("/administracion/historial?categoria=ADELANTO");
    await expect(page.getByText(/(definió|cambió) el adelanto mínimo/).first()).toBeVisible();
  });

  test("si otra persona lo cambia mientras se edita, no se pisa: se avisa y el segundo intento se guarda", async ({ browser }) => {
    const [primera, segunda] = await Promise.all([browser.newPage(), browser.newPage()]);
    await abrirTarifas(primera);
    await abrirTarifas(segunda);
    const deLaPrimera = (await porcentaje(primera).inputValue()) === "40" ? "45" : "40";
    const deLaSegunda = deLaPrimera === "40" ? "55" : "60";

    await porcentaje(primera).fill(deLaPrimera);
    await tarjeta(primera).getByRole("button", { name: "Guardar adelanto" }).click();
    await expect(avisoFlotante(primera, /Adelanto guardado/)).toBeVisible();
    await porcentaje(segunda).fill(deLaSegunda);
    await tarjeta(segunda).getByRole("button", { name: "Guardar adelanto" }).click();

    await expect(tarjeta(segunda).getByText(`El adelanto cambió mientras se editaba: ahora es de ${deLaPrimera} %. Revísalo y guarda otra vez.`)).toBeVisible();
    await expect(porcentaje(segunda)).toHaveValue(deLaSegunda);
    await tarjeta(segunda).getByRole("button", { name: "Guardar adelanto" }).click();
    await expect(avisoFlotante(segunda, /Adelanto guardado/)).toBeVisible();
    await primera.reload();
    await primera.getByRole("tab", { name: "Tarifas" }).click();
    await expect(porcentaje(primera)).toHaveValue(deLaSegunda);
    await Promise.all([primera.close(), segunda.close()]);
  });

  test("no deja guardar un porcentaje fuera de 1 a 100", async ({ page }) => {
    await abrirTarifas(page);

    await porcentaje(page).fill("0");
    await tarjeta(page).getByRole("button", { name: "Guardar adelanto" }).click();

    await expect(tarjeta(page).getByText("Usa un número entero de 1 a 100.")).toBeVisible();
    const respuesta = await guardarRegla(page.request, "/api/adelanto", { porcentaje: "101" });
    expect(respuesta.status()).toBe(400);
  });
});
