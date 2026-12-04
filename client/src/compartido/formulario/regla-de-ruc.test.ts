import { describe, expect, it } from "vitest";
import { reglaDeRuc } from "./regla-de-ruc";

describe("reglaDeRuc", () => {
  it.each(["20131312955", "10467793549", "20100190797"])("acepta %s", (ruc) => {
    expect(reglaDeRuc(ruc)).toBeUndefined();
  });

  it.each([
    ["", "Ingresa el RUC."],
    ["2013131295A", "El RUC solo tiene números."],
    ["2013131295", "El RUC tiene 11 dígitos."],
    ["30131312955", "El RUC empieza con 10, 15, 16, 17 o 20."],
    ["20131312954", "El RUC no es válido: revisa sus dígitos."],
  ])("rechaza «%s»", (ruc, mensaje) => {
    expect(reglaDeRuc(ruc)).toBe(mensaje);
  });
});
