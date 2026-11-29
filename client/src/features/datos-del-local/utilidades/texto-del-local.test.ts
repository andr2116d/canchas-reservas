import { describe, expect, it } from "vitest";
import { filtrarDireccion, filtrarRazonSocial, reglaDeDireccion, reglaDeRazonSocial } from "./texto-del-local";

describe("textos del local", () => {
  it("al escribir descarta los caracteres que no van en una razón social", () => {
    expect(filtrarRazonSocial("La <Previa> & Cía. S.A.C.; {x}")).toBe("La Previa & Cía. S.A.C. x");
  });

  it("al escribir descarta los caracteres que no van en una dirección", () => {
    expect(filtrarDireccion("Av. Larco N.° 123 <b>#4</b>")).toBe("Av. Larco N.° 123 b#4/b");
  });

  it.each([
    ["", "Ingresa la razón social."],
    ["AB", "La razón social debe tener al menos 3 caracteres."],
    ["A".repeat(151), "La razón social no puede tener más de 150 caracteres."],
    ["123 45", "La razón social debe tener letras."],
  ])("la razón social «%s» no vale", (texto, mensaje) => {
    expect(reglaDeRazonSocial(texto)).toBe(mensaje);
  });

  it("acepta una dirección con número e interior", () => {
    expect(reglaDeDireccion("Av. América Sur 1234 - Int. 2")).toBeUndefined();
    expect(reglaDeDireccion("Av 1")).toBe("La dirección debe tener al menos 5 caracteres.");
  });
});
