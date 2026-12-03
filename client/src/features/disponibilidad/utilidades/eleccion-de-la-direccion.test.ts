import { describe, expect, it } from "vitest";
import { direccionDeLaEleccion, leerEleccionDeLaDireccion } from "./eleccion-de-la-direccion";

const leer = (texto: string) => leerEleccionDeLaDireccion(new URLSearchParams(texto));

describe("leerEleccionDeLaDireccion", () => {
  it("lee el día, el tipo, la hora y la cancha", () => {
    expect(leer("fecha=2026-12-05&tipo=FUTBOL_7&desde=20:00&cancha=12")).toEqual({ fecha: "2026-12-05", tipo: "FUTBOL_7", desde: "20:00", canchaId: 12 });
  });

  it("ignora cada valor con otra forma, sin descartar los demás", () => {
    expect(leer("fecha=5-12-2026&tipo=FUTBOL_11&desde=8pm&cancha=12")).toEqual({ canchaId: 12 });
    expect(leer("fecha=2026-12-05&cancha=abc")).toEqual({ fecha: "2026-12-05" });
  });

  it("ignora una cancha fuera de los ids que acepta la API", () => {
    expect(leer("cancha=0")).toEqual({});
    expect(leer("cancha=-3")).toEqual({});
    expect(leer("cancha=99999999999")).toEqual({});
  });

  it("sin nada en la dirección no elige nada", () => {
    expect(leer("")).toEqual({});
  });
});

describe("direccionDeLaEleccion", () => {
  it("arma la dirección de reservar con lo elegido", () => {
    expect(direccionDeLaEleccion({ fecha: "2026-12-05", tipo: "FUTBOL_5", desde: "20:00" })).toBe("/reservar?fecha=2026-12-05&tipo=FUTBOL_5&desde=20%3A00");
  });

  it("sin elección lleva a reservar sin parámetros", () => {
    expect(direccionDeLaEleccion({})).toBe("/reservar");
  });
});
