import { describe, expect, it } from "vitest";
import { direccionDeLaEleccion } from "@/compartido/sitio/direccion-de-reservar";
import { leerEleccionDeLaDireccion } from "./eleccion-de-la-direccion";

const leer = (texto: string) => leerEleccionDeLaDireccion(new URLSearchParams(texto));

describe("leerEleccionDeLaDireccion", () => {
  it("lee el día, el tipo, la hora, la cancha y la cantidad de turnos", () => {
    expect(leer("fecha=2026-12-05&tipo=FUTBOL_7&desde=20:00&cancha=12&turnos=3")).toEqual({
      fecha: "2026-12-05",
      tipo: "FUTBOL_7",
      desde: "20:00",
      canchaId: 12,
      turnos: 3,
    });
  });

  it("ignora cada valor con otra forma, sin descartar los demás", () => {
    expect(leer("fecha=5-12-2026&tipo=FUTBOL_11&desde=8pm&cancha=12&turnos=99")).toEqual({ canchaId: 12 });
    expect(leer("fecha=2026-12-05&cancha=abc&turnos=1")).toEqual({ fecha: "2026-12-05" });
    expect(leer("fecha=2026-12-05&turnos=0")).toEqual({ fecha: "2026-12-05" });
    expect(leer("fecha=2026-12-05&turnos=-1")).toEqual({ fecha: "2026-12-05" });
  });

  it("ignora una cancha fuera de los ids que acepta la API", () => {
    expect(leer("cancha=0")).toEqual({});
    expect(leer("cancha=-3")).toEqual({});
    expect(leer("cancha=99999999999")).toEqual({});
  });

  it("sin nada en la dirección no elige nada", () => {
    expect(leer("")).toEqual({});
  });

  it("arma la dirección de reservar con turnos solo cuando es mayor a uno", () => {
    expect(direccionDeLaEleccion({ fecha: "2026-12-05", tipo: "FUTBOL_5", desde: "19:00", canchaId: 1 })).toBe(
      "/reservar?fecha=2026-12-05&tipo=FUTBOL_5&desde=19%3A00&cancha=1",
    );
    expect(direccionDeLaEleccion({ fecha: "2026-12-05", tipo: "FUTBOL_5", desde: "19:00", canchaId: 1, turnos: 1 })).toBe(
      "/reservar?fecha=2026-12-05&tipo=FUTBOL_5&desde=19%3A00&cancha=1",
    );
    expect(direccionDeLaEleccion({ fecha: "2026-12-05", tipo: "FUTBOL_5", desde: "19:00", canchaId: 1, turnos: 3 })).toBe(
      "/reservar?fecha=2026-12-05&tipo=FUTBOL_5&desde=19%3A00&cancha=1&turnos=3",
    );
  });
});
