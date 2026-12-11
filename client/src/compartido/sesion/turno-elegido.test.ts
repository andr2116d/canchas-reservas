import { describe, expect, it } from "vitest";
import { conElTurno, destinoConTurno, leerTurnoElegido } from "./turno-elegido";

const TURNO = { canchaId: 3, fecha: "2026-11-28", desde: "19:00" };

describe("Turno elegido en la dirección", () => {
  it("lee la cancha, la fecha, la hora y la cantidad de turnos seguidos", () => {
    expect(leerTurnoElegido(new URLSearchParams("cancha=3&fecha=2026-11-28&desde=19%3A00"))).toEqual(TURNO);
    expect(leerTurnoElegido(new URLSearchParams("cancha=3&fecha=2026-11-28&desde=19%3A00&turnos=3"))).toEqual({ ...TURNO, turnos: 3 });
    expect(leerTurnoElegido(new URLSearchParams("cancha=3&fecha=2026-11-28&desde=19%3A00&turnos=1"))).toEqual(TURNO);
  });

  it.each([
    ["cero", "0"],
    ["negativo", "-2"],
    ["mayor al máximo", "25"],
    ["decimal", "2.5"],
    ["con cero adelante", "02"],
    ["con letras", "2a"],
    ["con carácter nulo", "2\0"],
  ])("ignora una cantidad de turnos inválida (%s) y conserva el turno de uno", (_, valor) => {
    const parametros = new URLSearchParams({ cancha: "3", fecha: "2026-11-28", desde: "19:00", turnos: valor });
    expect(leerTurnoElegido(parametros)).toEqual(TURNO);
  });

  it.each([
    ["sin cancha", "fecha=2026-11-28&desde=19:00"],
    ["cancha con letras", "cancha=3a&fecha=2026-11-28&desde=19:00"],
    ["cancha cero", "cancha=0&fecha=2026-11-28&desde=19:00"],
    ["cancha enorme", "cancha=99999999999&fecha=2026-11-28&desde=19:00"],
    ["fecha con otro formato", "cancha=3&fecha=28/11/2026&desde=19:00"],
    ["hora con otro formato", "cancha=3&fecha=2026-11-28&desde=7pm"],
  ])("ignora un turno %s", (_, texto) => {
    expect(leerTurnoElegido(new URLSearchParams(texto))).toBeUndefined();
  });

  it("agrega el turno a una ruta y solo incluye turnos cuando es más de uno", () => {
    expect(conElTurno("/iniciar-sesion", TURNO)).toBe("/iniciar-sesion?cancha=3&fecha=2026-11-28&desde=19%3A00");
    expect(conElTurno("/iniciar-sesion", { ...TURNO, turnos: 1 })).toBe("/iniciar-sesion?cancha=3&fecha=2026-11-28&desde=19%3A00");
    expect(conElTurno("/iniciar-sesion", { ...TURNO, turnos: 3 })).toBe("/iniciar-sesion?cancha=3&fecha=2026-11-28&desde=19%3A00&turnos=3");
    expect(conElTurno("/iniciar-sesion")).toBe("/iniciar-sesion");
  });

  it("tras ingresar, el jugador con un turno elegido vuelve a confirmarlo conservando los turnos", () => {
    expect(destinoConTurno("/inicio", TURNO)).toBe("/inicio/reservar/confirmar?cancha=3&fecha=2026-11-28&desde=19%3A00");
    expect(destinoConTurno("/inicio", { ...TURNO, turnos: 2 })).toBe("/inicio/reservar/confirmar?cancha=3&fecha=2026-11-28&desde=19%3A00&turnos=2");
    expect(destinoConTurno("/inicio")).toBe("/inicio");
    expect(destinoConTurno("/administracion", TURNO)).toBe("/administracion");
    expect(destinoConTurno("/cambiar-contrasena", TURNO)).toBe("/cambiar-contrasena");
  });
});
