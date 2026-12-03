import { describe, expect, it } from "vitest";
import { enlaceDeTelefono, telefonoLegible } from "./telefonos";

describe("teléfonos del local", () => {
  it("separa el celular en grupos de tres", () => {
    expect(telefonoLegible("987654321")).toBe("987 654 321");
  });

  it("muestra el código de ciudad del fijo entre paréntesis", () => {
    expect(telefonoLegible("044123456")).toBe("(044) 123456");
    expect(telefonoLegible("014567890")).toBe("(01) 4567890");
  });

  it("arma el enlace para llamar con el código de Perú", () => {
    expect(enlaceDeTelefono("987654321")).toBe("tel:+51987654321");
    expect(enlaceDeTelefono("044123456")).toBe("tel:+5144123456");
  });
});
