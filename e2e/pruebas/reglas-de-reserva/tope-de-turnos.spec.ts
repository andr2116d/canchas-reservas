import { expect, type Page, test } from "@playwright/test";
import { avisoFlotante } from "../../soporte/aviso-flotante";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";

// El tope es uno solo para el local: solo este archivo lo guarda, en orden y en un solo proyecto.
test.describe.configure({ mode: "serial" });

async function abrirHorario(pagina: Page) {
  await entrarComoAdministrador(pagina);
  await pagina.goto("/administracion/reglas-de-reserva");
  await pagina.getByRole("tab", { name: "Horario" }).click();
  // El tope vigente llega después de pintar la pestaña: se lee recién cuando el campo lo muestra.
  await expect(turnos(pagina)).toHaveValue(/^\d+$/);
}

const tarjeta = (pagina: Page) => pagina.getByRole("region", { name: "Turnos seguidos por reserva" });
const turnos = (pagina: Page) => tarjeta(pagina).getByRole("textbox", { name: /^Turnos seguidos/ });
const guardar = (pagina: Page) => tarjeta(pagina).getByRole("button", { name: "Guardar turnos" });
const otroValor = async (pagina: Page, a: string, b: string) => ((await turnos(pagina).inputValue()) === a ? b : a);

test.describe("en escritorio", () => {
  test.skip(({ isMobile }) => isMobile, "El tope es único: lo guarda un solo proyecto.");

  test("administración define el tope, ve cuántas horas son y queda en el historial", async ({ page }) => {
    await abrirHorario(page);
    const nuevo = await otroValor(page, "3", "5");

    await turnos(page).fill(nuevo);
    await expect(tarjeta(page).getByRole("status")).toContainText(`Hasta ${nuevo} turnos seguidos`);
    await guardar(page).click();

    await expect(avisoFlotante(page, "Turnos guardados. Rigen para las reservas nuevas; las ya hechas no cambian.")).toBeVisible();
    await page.reload();
    await page.getByRole("tab", { name: "Horario" }).click();
    await expect(turnos(page)).toHaveValue(nuevo);
    await expect(tarjeta(page).getByText(/Vigente desde .* por Valeria León Paredes/)).toBeVisible();
    await tarjeta(page).getByRole("link", { name: "Ver cambios" }).click();
    await expect(page).toHaveURL(/categoria=TOPE_DE_TURNOS/);
    await expect(page.getByText(/(definió|cambió) los turnos seguidos por reserva/).first()).toBeVisible();
  });

  test("no deja guardar un tope fuera de 1 a 24", async ({ page }) => {
    await abrirHorario(page);
    const antes = await turnos(page).inputValue();

    for (const valor of ["0", "25"]) {
      await turnos(page).fill(valor);
      await guardar(page).click();
      await expect(tarjeta(page).getByText("Usa un número entero de turnos, de 1 a 24.")).toBeVisible();
    }
    await page.reload();
    await page.getByRole("tab", { name: "Horario" }).click();
    await expect(turnos(page)).toHaveValue(antes);
  });

  test("si otra persona lo cambia mientras se edita, no se pisa: se avisa y el segundo intento se guarda", async ({ browser }) => {
    const [primera, segunda] = await Promise.all([browser.newPage(), browser.newPage()]);
    await abrirHorario(primera);
    await abrirHorario(segunda);
    const deLaPrimera = await otroValor(primera, "2", "6");
    const deLaSegunda = deLaPrimera === "2" ? "7" : "8";

    await turnos(primera).fill(deLaPrimera);
    await guardar(primera).click();
    await expect(avisoFlotante(primera, /Turnos guardados/)).toBeVisible();
    await turnos(segunda).fill(deLaSegunda);
    await guardar(segunda).click();

    await expect(tarjeta(segunda).getByText(`El tope cambió mientras se editaba: ahora es de ${deLaPrimera} turnos. Revísalo y guarda otra vez.`)).toBeVisible();
    await expect(turnos(segunda)).toHaveValue(deLaSegunda);
    await guardar(segunda).click();
    await expect(avisoFlotante(segunda, /Turnos guardados/)).toBeVisible();
    await primera.reload();
    await primera.getByRole("tab", { name: "Horario" }).click();
    await expect(turnos(primera)).toHaveValue(deLaSegunda);
    await Promise.all([primera.close(), segunda.close()]);
  });
});

test("en celular la tarjeta del tope se ve completa sin salirse de la pantalla", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Solo en celular.");
  await abrirHorario(page);

  await expect(turnos(page)).toBeVisible();
  const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(desborde).toBeLessThanOrEqual(0);
});
