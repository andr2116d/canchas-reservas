import { describe, expect, it } from "vitest";
import { prepararCapturaParaSubir } from "./comprimir-captura";

describe("prepararCapturaParaSubir", () => {
  it("rechaza archivos que no son JPG, PNG ni WebP", async () => {
    const svg = new File(["<svg/>"], "voucher.svg", { type: "image/svg+xml" });

    await expect(prepararCapturaParaSubir(svg)).rejects.toThrow(
      /JPG, PNG o WebP/i,
    );
  });

  it("rechaza archivos mayores a 2 MB cuando no se pueden comprimir más", async () => {
    const grande = new File([new Uint8Array(2 * 1024 * 1024 + 10)], "big.png", {
      type: "image/png",
    });

    await expect(prepararCapturaParaSubir(grande)).rejects.toThrow(/2 MB/i);
  });

  it("convierte una imagen PNG válida a base64 con vista previa", async () => {
    const bytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      ...new Array(120).fill(1),
    ]);
    const archivo = new File([bytes], "yape.png", { type: "image/png" });

    const resultado = await prepararCapturaParaSubir(archivo);

    expect(resultado.imagenBase64).toMatch(/^data:image\/png;base64,/);
    expect(resultado.vistaPrevia).toBe(resultado.imagenBase64);
  });
});
