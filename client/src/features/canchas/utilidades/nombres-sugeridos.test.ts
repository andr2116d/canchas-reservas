import { describe, expect, it } from "vitest";
import { nombresSugeridos, normalizarNombre } from "./nombres-sugeridos";

describe("nombresSugeridos", () => {
  it("empieza en Cancha 1 si no hay canchas", () => {
    expect(nombresSugeridos([], 3)).toEqual(["Cancha 1", "Cancha 2", "Cancha 3"]);
  });

  it("salta los números que ya se usan, sin importar mayúsculas ni tildes", () => {
    expect(nombresSugeridos(["Cancha 1", "CANCHA 3", "La Grande"], 2)).toEqual(["Cancha 2", "Cancha 4"]);
  });

  it("no propone un número que ya existe escrito con ceros a la izquierda", () => {
    expect(nombresSugeridos(["Cancha 01", "Cancha 002"], 2)).toEqual(["Cancha 3", "Cancha 4"]);
  });

  it("no propone un número que ya existe con abreviatura o con guion", () => {
    expect(nombresSugeridos(["Cancha N1", "Cancha #2", "Cancha-3"], 1)).toEqual(["Cancha 4"]);
  });

  it("compara como el server: la ñ es otra letra y los ceros a la izquierda no cuentan", () => {
    expect(normalizarNombre("La Peña")).not.toBe(normalizarNombre("La Pena"));
    expect(normalizarNombre("Cancha N.º 007")).toBe("cancha7");
    expect(normalizarNombre("Cancha 10")).toBe("cancha10");
  });
});
