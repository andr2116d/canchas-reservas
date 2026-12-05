import { describe, expect, it } from "vitest";
import type { DiaDelClub } from "../servicios/club";
import { horarioDeHoy } from "./horario-de-hoy";

const DIAS: DiaDelClub[] = [
  { dia: "SABADO", abre: "08:00", cierra: "22:00", inicioDeLaNoche: "18:00" },
  { dia: "DOMINGO", abre: "12:00", cierra: "24:00", inicioDeLaNoche: "20:00" },
];

describe("horarioDeHoy", () => {
  it("da las horas del día de la semana de la fecha del local", () => {
    expect(horarioDeHoy(DIAS, "2026-12-05")).toBe("Hoy de 08:00 a 22:00");
    expect(horarioDeHoy(DIAS, "2026-12-06")).toBe("Hoy de 12:00 a 24:00");
  });

  it("dice que hoy está cerrado si ese día no abre", () => {
    expect(horarioDeHoy(DIAS, "2026-12-07")).toBe("Hoy no abrimos");
  });
});
