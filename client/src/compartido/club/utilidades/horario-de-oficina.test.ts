import { describe, expect, it } from "vitest";
import { horarioDeOficinaEnPalabras } from "./horario-de-oficina";

describe("horarioDeOficinaEnPalabras", () => {
  it("junta los días seguidos", () => {
    expect(horarioDeOficinaEnPalabras({ dias: ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES"], abre: "08:00", cierra: "16:00" })).toBe("Lunes a viernes, de 08:00 a 16:00");
  });

  it("nombra los días sueltos en orden", () => {
    expect(horarioDeOficinaEnPalabras({ dias: ["LUNES", "MIERCOLES", "SABADO"], abre: "09:30", cierra: "13:00" })).toBe("Lunes, miércoles y sábado, de 09:30 a 13:00");
  });

  it("un solo día", () => {
    expect(horarioDeOficinaEnPalabras({ dias: ["SABADO"], abre: "09:00", cierra: "12:00" })).toBe("Sábado, de 09:00 a 12:00");
  });
});
