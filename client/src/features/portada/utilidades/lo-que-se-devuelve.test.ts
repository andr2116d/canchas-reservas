import { describe, expect, it } from "vitest";
import { clubDePrueba } from "../../../../test/compartido/club/club-de-prueba";
import { adelantoDeEjemplo, turnoMitadYMitad } from "./lo-que-se-devuelve";

const { tarifas } = clubDePrueba();

describe("adelantoDeEjemplo", () => {
  it("toma el adelanto de noche del primer tipo", () => {
    expect(adelantoDeEjemplo(tarifas)).toEqual({ monto: "40.00", turno: "fútbol 5 de noche" });
  });

  it("sin adelanto guardado no hay ejemplo", () => {
    expect(adelantoDeEjemplo(tarifas.map((t) => ({ ...t, adelantoNoche: null })))).toBeUndefined();
  });
});

describe("turnoMitadYMitad", () => {
  it("cobra la mitad de la tarifa de día y la mitad de la de noche, a 10 céntimos hacia abajo", () => {
    expect(turnoMitadYMitad(tarifas[0])).toBe("70.00");
    expect(turnoMitadYMitad({ ...tarifas[0], precioDia: "55.50", precioNoche: "80.30" })).toBe("67.90");
    expect(turnoMitadYMitad({ ...tarifas[0], precioDia: "55.50", precioNoche: "80.25" })).toBe("67.80");
  });
});
