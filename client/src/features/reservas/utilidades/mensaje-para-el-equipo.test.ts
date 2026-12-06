import { describe, expect, it } from "vitest";
import { mensajeParaElEquipo } from "./mensaje-para-el-equipo";

describe("mensajeParaElEquipo", () => {
  it("dice el día, la hora, la cancha, desde cuándo llegar y dónde", () => {
    expect(mensajeParaElEquipo({ fecha: "2026-12-07", desde: "19:00", cancha: "Cancha 3", llegada: "2026-12-07T23:30:00.000Z", direccion: "Av. Honorio Delgado Mz Q Lt 10, Trujillo" })).toBe(
      "Jugamos el lunes 7 de diciembre a las 19:00 en La Previa, Cancha 3. Lleguen desde las 18:30. Av. Honorio Delgado Mz Q Lt 10, Trujillo.",
    );
  });

  it("sin dirección guardada, no la inventa", () => {
    expect(mensajeParaElEquipo({ fecha: "2026-12-07", desde: "19:00", cancha: "Cancha 3", llegada: "2026-12-07T23:30:00.000Z", direccion: null })).toBe(
      "Jugamos el lunes 7 de diciembre a las 19:00 en La Previa, Cancha 3. Lleguen desde las 18:30.",
    );
  });
});
