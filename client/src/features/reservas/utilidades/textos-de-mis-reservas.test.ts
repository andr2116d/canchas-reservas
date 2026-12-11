import { describe, expect, it } from "vitest";
import { leerPaginaDelHistorial, partesDelDia, quedaPorCerrar, turnoTerminado } from "./textos-de-mis-reservas";

describe("textos de mis reservas", () => {
  it("parte una fecha del local en día de la semana, número y mes", () => {
    expect(partesDelDia("2026-11-29")).toEqual({ semana: "dom", dia: "29", mes: "nov" });
  });

  it("un turno que ocupa su lugar pero ya está en el historial queda por cerrar en el local", () => {
    expect(quedaPorCerrar("CONFIRMADA")).toBe(true);
    expect(quedaPorCerrar("EN_JUEGO")).toBe(true);
    expect(quedaPorCerrar("FINALIZADA")).toBe(false);
    expect(quedaPorCerrar("EXPIRADA")).toBe(false);
  });

  it("un turno terminó cuando la hora del server pasó su fin en Lima", () => {
    const turno = { fecha: "2026-11-28", hasta: "20:00" };
    expect(turnoTerminado(turno, "2026-11-29T00:59:00.000Z")).toBe(false);
    expect(turnoTerminado(turno, "2026-11-29T01:00:00.000Z")).toBe(true);
  });

  it("un turno que termina a medianoche lo hace al empezar el día siguiente", () => {
    const turno = { fecha: "2026-11-28", hasta: "24:00" };
    expect(turnoTerminado(turno, "2026-11-29T04:59:00.000Z")).toBe(false);
    expect(turnoTerminado(turno, "2026-11-29T05:00:00.000Z")).toBe(true);
  });

  it.each([
    [undefined, 1],
    ["3", 3],
    ["0", 1],
    ["-2", 1],
    ["dos", 1],
    ["100001", 1],
    [["2", "3"], 1],
  ])("la página %j de la dirección se lee como %i", (texto, pagina) => {
    expect(leerPaginaDelHistorial(texto)).toBe(pagina);
  });
});
