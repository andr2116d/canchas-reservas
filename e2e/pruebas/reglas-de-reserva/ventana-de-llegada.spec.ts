import { expect, type Page, test } from "@playwright/test";
import { avisoFlotante } from "../../soporte/aviso-flotante";
import { guardarRegla } from "../../soporte/reglas-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";

// La ventana es una sola para el local: solo este archivo la cambia en este proyecto, en orden.
test.describe.configure({ mode: "serial" });
test.skip(({ isMobile }) => isMobile, "La ventana es única: la guarda un solo proyecto.");

async function abrirHorario(pagina: Page) {
  await entrarComoAdministrador(pagina);
  await pagina.goto("/administracion/reglas-de-reserva");
  await pagina.getByRole("tab", { name: "Horario" }).click();
}

const tarjeta = (pagina: Page) => pagina.getByRole("region", { name: "Ventana de check-in" });
const antes = (pagina: Page) => tarjeta(pagina).getByLabel(/^Antes del inicio/);
const guardar = (pagina: Page) => tarjeta(pagina).getByRole("button", { name: "Guardar ventana" });

test("si otra persona la cambia mientras se edita, no se pisa: se avisa y el segundo intento se guarda", async ({ browser }) => {
  const [primera, segunda] = await Promise.all([browser.newPage(), browser.newPage()]);
  await abrirHorario(primera);
  await abrirHorario(segunda);
  const despues = await tarjeta(primera).getByLabel(/^Después del inicio/).inputValue();
  const original = { minutosAntes: Number(await antes(primera).inputValue()), minutosDespues: Number(despues) };
  const deLaPrimera = original.minutosAntes === 40 ? "45" : "40";
  const deLaSegunda = deLaPrimera === "40" ? "55" : "60";

  try {
    await antes(primera).fill(deLaPrimera);
    await guardar(primera).click();
    await expect(avisoFlotante(primera, /Ventana guardada/)).toBeVisible();
    await antes(segunda).fill(deLaSegunda);
    await guardar(segunda).click();

    await expect(tarjeta(segunda).getByText(`La ventana cambió mientras se editaba: ahora es de ${deLaPrimera} min antes y ${despues} min después. Revísala y guarda otra vez.`)).toBeVisible();
    await expect(antes(segunda)).toHaveValue(deLaSegunda);
    await guardar(segunda).click();
    await expect(avisoFlotante(segunda, /Ventana guardada/)).toBeVisible();
    await primera.reload();
    await primera.getByRole("tab", { name: "Horario" }).click();
    await expect(antes(primera)).toHaveValue(deLaSegunda);
  } finally {
    // Las demás pruebas cuentan con la ventana que había.
    expect((await guardarRegla(primera.request, "/api/ventana-de-llegada", original)).ok()).toBe(true);
    await Promise.all([primera.close(), segunda.close()]);
  }
});
