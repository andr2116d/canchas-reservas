import { describe, expect, it } from "vitest";
import { errorDelCorreoDelPago, pideOtroCorreo } from "./correo-del-pago";

const LARGO = `${"a".repeat(45)}@correo.pe`;

describe("correo del pago", () => {
  it("pide otro solo si el de la cuenta pasa el tope de la pasarela", () => {
    expect(pideOtroCorreo("ana@correo.pe", 50)).toBe(false);
    expect(pideOtroCorreo(LARGO, 50)).toBe(true);
    expect(pideOtroCorreo(LARGO, null)).toBe(false);
  });

  it("exige un correo válido dentro del tope", () => {
    expect(errorDelCorreoDelPago(" ", 50)).toBe("Ingresa un correo para este pago.");
    expect(errorDelCorreoDelPago("ana", 50)).toBe("El correo no tiene un formato válido.");
    expect(errorDelCorreoDelPago(LARGO, 50)).toBe("Ingresa un correo de hasta 50 caracteres: la pasarela no acepta uno más largo.");
    expect(errorDelCorreoDelPago("ana@correo.pe", 50)).toBeUndefined();
  });
});
