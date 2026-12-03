import { describe, expect, it } from "vitest";
import { unaReservaEnMiLista } from "../../../../test/features/reservas/mis-reservas-de-prueba";
import type { ReservaEnMiLista } from "../servicios/reservas";
import { loMismoDeSiempre } from "./lo-mismo-de-siempre";

const jugada = (cambios: Partial<ReservaEnMiLista> = {}) =>
  unaReservaEnMiLista({ estado: "FINALIZADA", cancha: { nombre: "Cancha 4", tipo: "FUTBOL_5", tieneIluminacion: true }, fecha: "2026-11-26", desde: "20:00", hasta: "21:00", ...cambios });
// Jueves 3 de diciembre, 17:10 en Lima.
const AHORA = "2026-12-03T22:10:00.000Z";

describe("loMismoDeSiempre", () => {
  it("propone el mismo tipo y la misma hora el próximo mismo día de la semana", () => {
    // El 26 de noviembre fue jueves: hoy también lo es, así que propone el jueves siguiente.
    expect(loMismoDeSiempre([jugada()], AHORA)).toEqual({
      cancha: "Cancha 4",
      dia: "jueves",
      desde: "20:00",
      direccion: "/reservar?fecha=2026-12-10&tipo=FUTBOL_5&desde=20%3A00",
    });
  });

  it("si el día de la semana aún no llegó, propone el de esta semana", () => {
    expect(loMismoDeSiempre([jugada({ fecha: "2026-11-28" })], AHORA)?.direccion).toBe("/reservar?fecha=2026-12-05&tipo=FUTBOL_5&desde=20%3A00");
  });

  it("solo cuenta un partido jugado: se salta las canceladas, ausentes o vencidas", () => {
    const historial = [jugada({ estado: "CANCELADA", cancha: { nombre: "Cancha 9", tipo: "FUTBOL_7", tieneIluminacion: true } }), jugada({ estado: "EXPIRADA" }), jugada({ fecha: "2026-11-21", desde: "19:00" })];

    expect(loMismoDeSiempre(historial, AHORA)).toMatchObject({ cancha: "Cancha 4", dia: "sábado", desde: "19:00" });
  });

  it("sin partidos jugados no propone nada", () => {
    expect(loMismoDeSiempre([], AHORA)).toBeUndefined();
    expect(loMismoDeSiempre([jugada({ estado: "AUSENTE" })], AHORA)).toBeUndefined();
  });
});
