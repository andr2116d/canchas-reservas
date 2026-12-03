import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useDesafioDeLaHoja } from "./use-desafio-de-la-hoja";

function unFormulario(solucion?: string): HTMLFormElement {
  const formulario = document.createElement("form");
  if (solucion !== undefined) {
    const campo = Object.assign(document.createElement("input"), { type: "hidden", name: "altcha", value: solucion });
    formulario.append(campo);
  }
  return formulario;
}

describe("useDesafioDeLaHoja", () => {
  it("toma la solución que el widget deja en su campo oculto", async () => {
    const { result } = renderHook(() => useDesafioDeLaHoja(true));

    expect(await result.current.esperar(unFormulario("solucion"))).toEqual({ desafio: "solucion" });
  });

  it("si la verificación no termina a tiempo no da solución", async () => {
    const { result } = renderHook(() => useDesafioDeLaHoja(true, 400));

    expect(await result.current.esperar(unFormulario(""))).toBeNull();
  });

  it("con sesión de jugador no pide solución", async () => {
    const { result } = renderHook(() => useDesafioDeLaHoja(false));

    expect(await result.current.esperar(unFormulario())).toEqual({});
  });
});
