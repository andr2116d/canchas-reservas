import { describe, expect, it } from "vitest";
import { errorDelCorreoDelPago, pideOtroCorreo } from "./correo-del-pago";

const LARGO = `${"a".repeat(45)}@correo.pe`;

describe("correo del pago", () => {
  it("pide otro solo si el de la cuenta pasa de 50 caracteres", () => {
    expect(pideOtroCorreo("ana@correo.pe")).toBe(false);
    expect(pideOtroCorreo(LARGO)).toBe(true);
  });

  it("exige un correo válido de hasta 50 caracteres", () => {
    expect(errorDelCorreoDelPago(" ")).toBe("Ingresa un correo para este pago.");
    expect(errorDelCorreoDelPago("ana")).toBe("El correo no tiene un formato válido.");
    expect(errorDelCorreoDelPago(LARGO)).toBe("Ingresa un correo de hasta 50 caracteres: la pasarela no acepta uno más largo.");
    expect(errorDelCorreoDelPago("ana@correo.pe")).toBeUndefined();
  });
});
