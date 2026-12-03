import { describe, expect, it } from "vitest";
import { type EstadoDelLocal, loQueFaltaParaReservar } from "./lo-que-falta-para-reservar";

const LISTO: EstadoDelLocal = {
  hayHorario: true,
  hayAdelanto: true,
  hayRegla: true,
  tiposOperativos: ["FUTBOL_5", "FUTBOL_7"],
  tiposConTarifa: ["FUTBOL_5", "FUTBOL_7"],
};

describe("loQueFaltaParaReservar", () => {
  it("con todo guardado no falta nada", () => {
    expect(loQueFaltaParaReservar(LISTO)).toEqual([]);
  });

  it("dice cada regla que falta, en el orden en que se configura, con dónde se define", () => {
    const faltantes = loQueFaltaParaReservar({ ...LISTO, hayHorario: false, hayAdelanto: false, hayRegla: false });

    expect(faltantes.map((f) => f.texto)).toEqual(["Falta el horario de atención.", "Falta el adelanto mínimo.", "Falta la regla de cancelación."]);
    expect(faltantes.map((f) => f.donde)).toEqual(["Reglas de reserva › Horario", "Reglas de reserva › Tarifas", "Reglas de reserva › Cancelación"]);
    expect(new Set(faltantes.map((f) => f.ruta))).toEqual(new Set(["/administracion/reglas-de-reserva"]));
  });

  it("sin canchas operativas pide agregarlas y no habla de tarifas", () => {
    const faltantes = loQueFaltaParaReservar({ ...LISTO, tiposOperativos: [], tiposConTarifa: [] });

    expect(faltantes).toEqual([{ texto: "No hay canchas operativas.", donde: "Canchas", ruta: "/administracion/canchas" }]);
  });

  it("avisa del tipo que tiene canchas pero no tarifa, porque esas canchas no ofrecen turnos", () => {
    const faltantes = loQueFaltaParaReservar({ ...LISTO, tiposConTarifa: ["FUTBOL_5"] });

    expect(faltantes).toEqual([{ texto: "Fútbol 7 no tiene tarifa: sus canchas no ofrecen turnos.", donde: "Reglas de reserva › Tarifas", ruta: "/administracion/reglas-de-reserva" }]);
  });

  it("un tipo sin canchas operativas no necesita tarifa", () => {
    expect(loQueFaltaParaReservar({ ...LISTO, tiposOperativos: ["FUTBOL_5"], tiposConTarifa: ["FUTBOL_5"] })).toEqual([]);
  });
});
