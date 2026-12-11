import { randomInt } from "node:crypto";
import { expect, type APIRequestContext, type Page } from "@playwright/test";

export function operacionDePrueba() {
  return String(randomInt(1_000_000_000, 10_000_000_000));
}

async function fotoDePrueba(pagina: Page, numero = operacionDePrueba()) {
  const base64 = await pagina.evaluate((operacion) => {
    const imagen = document.createElement("canvas");
    imagen.width = 220;
    imagen.height = 80;
    const contexto = imagen.getContext("2d")!;
    contexto.fillStyle = "#ffffff";
    contexto.fillRect(0, 0, imagen.width, imagen.height);
    contexto.fillStyle = "#162a21";
    contexto.font = "16px sans-serif";
    contexto.fillText("Comprobante de prueba", 16, 30);
    contexto.fillText(operacion, 16, 55);
    return imagen.toDataURL("image/png").split(",")[1];
  }, numero);
  return Buffer.from(base64, "base64");
}

export async function adjuntarFotoDePago(pagina: Page, operacion?: string) {
  await pagina.getByLabel("Foto del comprobante de pago").setInputFiles({
    name: "comprobante.png", mimeType: "image/png", buffer: await fotoDePrueba(pagina, operacion),
  });
  await expect(pagina.getByText("Foto adjunta", { exact: true })).toBeVisible();
}

export async function subirFotoPorApi(peticion: APIRequestContext, pagina: Page) {
  const respuesta = await peticion.post("/api/recepcion/evidencias-de-pago", {
    data: { imagenBase64: (await fotoDePrueba(pagina)).toString("base64") },
  });
  expect(respuesta.status(), await respuesta.text()).toBe(201);
  return ((await respuesta.json()) as { id: number }).id;
}
