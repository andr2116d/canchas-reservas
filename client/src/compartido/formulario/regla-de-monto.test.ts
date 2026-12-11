import { describe, expect, it } from "vitest";
import { reglaDeMonto, reglaDeMontoCobrable } from "./regla-de-monto";

describe("reglaDeMonto", () => {
  it.each(["15", "15.5", "15,50"])("acepta «%s»", (monto) => {
    expect(reglaDeMonto(monto)).toBeUndefined();
  });

  it.each([
    ["", "Ingresa el monto."],
    ["0", "El monto debe ser mayor que cero."],
    ["0,00", "El monto debe ser mayor que cero."],
    ["-5", "Ingresa el monto en soles, por ejemplo 50 o 49.90."],
    ["1.999", "Usa como máximo dos decimales."],
    ["100000", "El monto no puede pasar de S/ 99999.99."],
  ])("rechaza «%s»", (monto, mensaje) => {
    expect(reglaDeMonto(monto)).toBe(mensaje);
  });
});

describe("reglaDeMontoCobrable", () => {
  it.each(["12.50", "12,5", "60"])("acepta «%s», que se puede cobrar en efectivo", (monto) => {
    expect(reglaDeMontoCobrable(monto)).toBeUndefined();
  });

  it("rechaza céntimos que no se pueden dar en efectivo, con el mismo mensaje del server", () => {
    expect(reglaDeMontoCobrable("12.55")).toBe("Usa múltiplos de 10 céntimos, por ejemplo 12.50: se tiene que poder cobrar en efectivo.");
  });

  it("valida igual que cualquier monto", () => {
    expect(reglaDeMontoCobrable("0")).toBe("El monto debe ser mayor que cero.");
  });
});
