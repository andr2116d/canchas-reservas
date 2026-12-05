import { expect, test } from "@playwright/test";
import { vigilarLaPolitica } from "../../soporte/politica-de-seguridad";

test("cada página llega con las cabeceras de seguridad y sin violar su política", async ({ page }) => {
  const violaciones = vigilarLaPolitica(page);

  const respuesta = await page.goto("/iniciar-sesion");
  const cabeceras = respuesta!.headers();

  expect(cabeceras["content-security-policy"]).toContain("default-src 'self'");
  expect(cabeceras["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(cabeceras["x-content-type-options"]).toBe("nosniff");
  expect(cabeceras["x-frame-options"]).toBe("DENY");
  expect(cabeceras["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  await expect(page.getByLabel("Correo")).toBeVisible();
  expect(violaciones).toEqual([]);
});

for (const ruta of ["/", "/reservar", "/canchas", "/legal/terminos", "/legal/privacidad", "/legal/cancelaciones", "/legal/cookies"]) {
  test(`${ruta} llega con la política de seguridad y no la viola`, async ({ page }) => {
    const violaciones = vigilarLaPolitica(page);

    const respuesta = await page.goto(ruta);

    expect(respuesta!.headers()["content-security-policy"]).toContain("default-src 'self'");
    expect(respuesta!.headers()["x-frame-options"]).toBe("DENY");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(violaciones).toEqual([]);
  });
}

