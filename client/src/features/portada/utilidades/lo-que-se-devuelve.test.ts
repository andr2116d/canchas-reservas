import { describe, expect, it } from "vitest";
import { clubDePrueba } from "../../../../test/compartido/club/club-de-prueba";
import { adelantoDeEjemplo, devolucionDelAdelanto, turnoMitadYMitad } from "./lo-que-se-devuelve";

const { tarifas } = clubDePrueba();

describe("devolucionDelAdelanto", () => {
  it("devuelve el porcentaje del adelanto a 10 céntimos hacia arriba, como el server", () => {
    expect(devolucionDelAdelanto("40.00", 100)).toBe("40.00");
    expect(devolucionDelAdelanto("40.00", 50)).toBe("20.00");
    expect(devolucionDelAdelanto("33.30", 50)).toBe("16.70");
    expect(devolucionDelAdelanto("40.00", 0)).toBe("0.00");
  });

  it("al redondear hacia arriba nunca pasa del adelanto", () => {
    expect(devolucionDelAdelanto("41.67", 100)).toBe("41.67");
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
  it("cobra la mitad de la tarifa de día y la mitad de la de noche, a 10 céntimos hacia abajo", () => {
    expect(turnoMitadYMitad(tarifas[0])).toBe("70.00");
    expect(turnoMitadYMitad({ ...tarifas[0], precioDia: "55.50", precioNoche: "80.30" })).toBe("67.90");
    expect(turnoMitadYMitad({ ...tarifas[0], precioDia: "55.50", precioNoche: "80.25" })).toBe("67.80");
  });
});
