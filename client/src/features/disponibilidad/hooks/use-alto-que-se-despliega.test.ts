import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAltoQueSeDespliega } from "./use-alto-que-se-despliega";

type AlCambiar = (entradas: { borderBoxSize: { blockSize: number }[] }[]) => void;

function simularObservador() {
  const observador = { alCambiar: undefined as AlCambiar | undefined, desconectar: vi.fn() };
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(alCambiar: AlCambiar) { observador.alCambiar = alCambiar; }
      observe() {}
      disconnect() { observador.desconectar(); }
    },
  );
  return observador;
}

function montar() {
  const contenido = document.createElement("div");
  const resultado = renderHook(() => {
    const despliegue = useAltoQueSeDespliega<HTMLDivElement>();
    despliegue.contenido.current ??= contenido;
    return despliegue;
  });
  return resultado;
}

describe("useAltoQueSeDespliega", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sin medir el contenido deja el alto natural", () => {
    simularObservador();

    const { result } = montar();

    expect(result.current.estilo).toBeUndefined();
  });

  it("sigue el alto del contenido cada vez que cambia, para que la transición lo despliegue", () => {
    const observador = simularObservador();
    const { result, rerender } = montar();
    rerender();

    act(() => observador.alCambiar?.([{ borderBoxSize: [{ blockSize: 120 }] }]));
    expect(result.current.estilo).toEqual({ height: 120 });
    act(() => observador.alCambiar?.([{ borderBoxSize: [{ blockSize: 340 }] }]));

    expect(result.current.estilo).toEqual({ height: 340 });
  });

  it("deja de medir al desmontarse", () => {
    const observador = simularObservador();
    const { unmount, rerender } = montar();
    rerender();

    unmount();

    expect(observador.desconectar).toHaveBeenCalled();
  });
});
