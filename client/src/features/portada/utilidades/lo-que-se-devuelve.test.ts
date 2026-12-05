import { describe, expect, it } from "vitest";
import { clubDePrueba } from "../../../../test/compartido/club/club-de-prueba";
import { adelantoDeEjemplo, devolucionDelAdelanto, turnoMitadYMitad } from "./lo-que-se-devuelve";

const { tarifas } = clubDePrueba();

describe("devolucionDelAdelanto", () => {
  it("devuelve el porcentaje del adelanto, redondeado a céntimos", () => {
    expect(devolucionDelAdelanto("40.00", 100)).toBe("40.00");
    expect(devolucionDelAdelanto("40.00", 50)).toBe("20.00");
    expect(devolucionDelAdelanto("33.33", 50)).toBe("16.67");
    expect(devolucionDelAdelanto("40.00", 0)).toBe("0.00");
  });
});

describe("adelantoDeEjemplo", () => {
  it("toma el adelanto de noche del primer tipo", () => {
    expect(adelantoDeEjemplo(tarifas)).toEqual({ monto: "40.00", turno: "fútbol 5 de noche" });
  });

  it("sin adelanto guardado no hay ejemplo", () => {
    expect(adelantoDeEjemplo(tarifas.map((t) => ({ ...t, adelantoNoche: null })))).toBeUndefined();
  });
});

describe("turnoMitadYMitad", () => {
  it("cobra la mitad de la tarifa de día y la mitad de la de noche", () => {
    expect(turnoMitadYMitad(tarifas[0])).toBe("70.00");
    expect(turnoMitadYMitad({ ...tarifas[0], precioDia: "55.50", precioNoche: "80.25" })).toBe("67.88");
  });
});
