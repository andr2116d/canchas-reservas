import { describe, expect, it } from "vitest";
import { horasDelTope } from "./horas-del-tope";

describe("horasDelTope", () => {
  it("dice cuántas horas son en cada tipo con tarifa, según la duración de su turno", () => {
    expect(horasDelTope(4, [{ tipo: "FUTBOL_5", horas: 1 }, { tipo: "FUTBOL_7", horas: 2 }])).toBe("4 h en fútbol 5 · 8 h en fútbol 7");
  });

  it("con un solo turno y un solo tipo, una sola cifra", () => {
    expect(horasDelTope(1, [{ tipo: "FUTBOL_5", horas: 1 }])).toBe("1 h en fútbol 5");
  });

  it("sin tarifas no se sabe cuánto dura un turno: no inventa horas", () => {
    expect(horasDelTope(4, [])).toBeUndefined();
  });
});
