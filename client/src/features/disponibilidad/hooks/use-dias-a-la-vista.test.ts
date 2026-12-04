import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDiasALaVista } from "./use-dias-a-la-vista";

/** Simula una pantalla de ese ancho para las consultas de `matchMedia`. */
function conAncho(ancho: number) {
  vi.stubGlobal("matchMedia", (consulta: string) => ({
    matches: ancho <= Number(/max-width: (\d+)px/.exec(consulta)?.[1] ?? 0),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

describe("useDiasALaVista", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    [320, 4],
    [390, 5],
    [1024, 7],
  ])("en una pantalla de %i px muestra %i días", (ancho, dias) => {
    conAncho(ancho);

    expect(renderHook(() => useDiasALaVista()).result.current).toBe(dias);
  });
});
