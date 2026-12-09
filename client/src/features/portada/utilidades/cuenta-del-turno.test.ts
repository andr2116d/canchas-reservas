import { describe, expect, it } from "vitest";
import { clubDePrueba } from "../../../../test/compartido/club/club-de-prueba";
import { cuentaDelTurno, jugadoresPermitidos, menorPrecioPorPersona, tituloDePrecios } from "./cuenta-del-turno";

const [futbol5, futbol7] = clubDePrueba().tarifas;

describe("cuentaDelTurno", () => {
  it("da el precio del turno de noche, cuánto pone cada uno y el adelanto que calculó el server", () => {
    expect(cuentaDelTurno(futbol5, "NOCHE", 10)).toEqual({ precio: "80.00", porPersona: "8.00", adelanto: "40.00", adelantoPorPersona: "4.00" });
  });

  it("de día usa el precio y el adelanto de día, y redondea hacia arriba al céntimo para que alcance", () => {
    expect(cuentaDelTurno(futbol7, "DIA", 14)).toEqual({ precio: "120.00", porPersona: "8.58", adelanto: "60.00", adelantoPorPersona: "4.29" });
  });

  it("sin adelanto guardado no lo inventa", () => {
    expect(cuentaDelTurno({ ...futbol5, adelantoDia: null, adelantoNoche: null }, "DIA", 10)).toMatchObject({ adelanto: null, adelantoPorPersona: null });
  });
});

describe("jugadoresPermitidos", () => {
  it("se queda entre 2 y 30 jugadores", () => {
    expect(jugadoresPermitidos(1)).toBe(2);
    expect(jugadoresPermitidos(31)).toBe(30);
    expect(jugadoresPermitidos(12)).toBe(12);
  });
});

describe("menorPrecioPorPersona", () => {
  it("da lo menos que pone cada uno, mirando cada tipo de día y de noche entre los que entran en su cancha", () => {
    expect(menorPrecioPorPersona([futbol5, futbol7])).toBe("6.00");
    expect(menorPrecioPorPersona([{ ...futbol7, precioDia: "70.00" }])).toBe("5.00");
  });

  it("sin tarifas no hay precio", () => {
    expect(menorPrecioPorPersona([])).toBeUndefined();
  });
});

describe("tituloDePrecios", () => {
  it("dice desde cuánto sale por persona", () => {
    expect(tituloDePrecios([futbol5, futbol7])).toBe("Desde S/ 6.00 por persona.");
  });

  it("sin tarifas no inventa un precio", () => {
    expect(tituloDePrecios([])).toBe("Pronto, nuestros precios.");
  });
});
