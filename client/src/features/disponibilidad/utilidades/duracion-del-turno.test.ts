import { describe, expect, it } from "vitest";
import { duraUnaHora, notaDelCobro, rangoDelTurno } from "./duracion-del-turno";

const turno = (desde: string, hasta: string, corto = false) => ({ desde, hasta, corto });

describe("duración del turno", () => {
  it("sabe si un turno completo dura una hora, aunque termine a medianoche; el corto siempre dice hasta cuándo va", () => {
    expect(duraUnaHora(turno("09:00", "10:00"))).toBe(true);
    expect(duraUnaHora(turno("23:00", "24:00"))).toBe(true);
    expect(duraUnaHora(turno("09:00", "11:00"))).toBe(false);
    expect(duraUnaHora(turno("21:00", "22:00", true))).toBe(false);
  });

  it("dice el turno de punta a punta", () => {
    expect(rangoDelTurno(turno("17:00", "19:00"))).toBe("de 17:00 a 19:00");
  });

  it("explica el cobro de un turno que empieza de día y termina de noche", () => {
    expect(notaDelCobro(turno("17:00", "19:00"), "18:00")).toBe("Cobrado en proporción: 1 h de día y 1 h de noche.");
    expect(notaDelCobro(turno("16:30", "19:00"), "18:00")).toBe("Cobrado en proporción: 1 h 30 min de día y 1 h de noche.");
  });

  it("explica el cobro de un turno corto, y si además cruza a la noche", () => {
    expect(notaDelCobro(turno("21:00", "22:00", true), "18:00")).toBe("Turno corto de 1 h, cobrado en proporción.");
    expect(notaDelCobro(turno("17:30", "18:30", true), "18:00")).toBe("Turno corto de 1 h, cobrado en proporción: 30 min de día y 30 min de noche.");
  });

  it("un turno completo de una sola franja no necesita nota", () => {
    expect(notaDelCobro(turno("19:00", "21:00"), "18:00")).toBeUndefined();
  });
});
