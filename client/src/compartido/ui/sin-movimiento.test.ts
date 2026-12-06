import { afterEach, describe, expect, it, vi } from "vitest";
import { sinMovimiento } from "./sin-movimiento";

const pedir = (reduce: boolean) => vi.stubGlobal("matchMedia", (consulta: string) => ({ matches: reduce && consulta.includes("reduce") }));

describe("sinMovimiento", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("dice que sí cuando se pidió menos movimiento", () => {
    pedir(true);

    expect(sinMovimiento()).toBe(true);
  });

  it("dice que no si no se pidió", () => {
    pedir(false);

    expect(sinMovimiento()).toBe(false);
  });
});
