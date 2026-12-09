import { describe, expect, it } from "vitest";
import type { HoraDelTipo } from "./turnos-por-hora";
import { franjaDe, precioMasBajo, textoDeLasFranjas } from "./franjas-del-dia";

const hora = (cambios: Partial<HoraDelTipo>) => ({ franja: "DIA", precio: "60.00", corto: false, ...cambios }) as HoraDelTipo;

describe("franjas del día", () => {
  it("un turno que cruza a la noche se busca de día, cuando empieza", () => {
    expect(franjaDe(hora({ franja: "MIXTA" }))).toBe("DIA");
    expect(franjaDe(hora({ franja: "NOCHE" }))).toBe("NOCHE");
  });

  it("el precio más bajo no cuenta el turno corto del final, que cuesta menos", () => {
    expect(precioMasBajo([hora({ precio: "80.00" }), hora({ precio: "60.00" }), hora({ precio: "30.00", corto: true })])).toBe("60.00");
  });

  it("si solo queda un turno corto, ese es el más bajo", () => {
    expect(precioMasBajo([hora({ precio: "30.00", corto: true })])).toBe("30.00");
  });

  it("dice el precio de cada franja una sola vez, desde su turno más barato", () => {
    const horas = [hora({ precio: "60.00" }), hora({ franja: "NOCHE", precio: "80.00" })];

    expect(textoDeLasFranjas(horas, "18:00")).toBe("De día S/ 60.00 · de noche S/ 80.00, desde las 18:00");
  });

  it("si solo quedan turnos de noche, solo dice la noche", () => {
    expect(textoDeLasFranjas([hora({ franja: "NOCHE", precio: "80.00" })], "18:00")).toBe("De noche S/ 80.00, desde las 18:00");
  });
});
