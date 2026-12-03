import { describe, expect, it } from "vitest";
import { direccionDeLaEleccion } from "./direccion-de-reservar";

describe("direccionDeLaEleccion", () => {
  it("arma la dirección de reservar con lo elegido", () => {
    expect(direccionDeLaEleccion({ fecha: "2026-12-05", tipo: "FUTBOL_5", desde: "20:00" })).toBe("/reservar?fecha=2026-12-05&tipo=FUTBOL_5&desde=20%3A00");
  });

  it("sin elección lleva a reservar sin parámetros", () => {
    expect(direccionDeLaEleccion({})).toBe("/reservar");
  });
});
