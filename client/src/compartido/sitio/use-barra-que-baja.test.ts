import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BAJA_DESDE, SUBE_ANTES_DE, useBarraQueBaja } from "./use-barra-que-baja";

let barra: HTMLElement;

function desplazarA(y: number) {
  Object.defineProperty(window, "scrollY", { value: y, configurable: true });
  window.dispatchEvent(new Event("scroll"));
}

describe("useBarraQueBaja", () => {
  beforeEach(() => {
    vi.stubGlobal("requestAnimationFrame", (alLlegar: FrameRequestCallback) => { alLlegar(0); return 1; });
    barra = document.createElement("header");
    desplazarA(0);
  });

  afterEach(() => vi.unstubAllGlobals());

  it("arriba de la página deja la barra arriba", () => {
    renderHook(() => useBarraQueBaja({ current: barra }));

    expect(barra).not.toHaveAttribute("data-abajo");
  });

  it("al bajar pasado el título, la barra baja", () => {
    renderHook(() => useBarraQueBaja({ current: barra }));

    desplazarA(BAJA_DESDE + 1);

    expect(barra).toHaveAttribute("data-abajo");
  });

  it("vuelve arriba solo cerca del comienzo, para no ir y venir con un roce", () => {
    renderHook(() => useBarraQueBaja({ current: barra }));
    desplazarA(BAJA_DESDE + 1);

    desplazarA(SUBE_ANTES_DE + 1);
    expect(barra).toHaveAttribute("data-abajo");
    desplazarA(SUBE_ANTES_DE - 1);

    expect(barra).not.toHaveAttribute("data-abajo");
  });

  it("si la página ya abre más abajo, la barra empieza abajo", () => {
    desplazarA(BAJA_DESDE + 400);

    renderHook(() => useBarraQueBaja({ current: barra }));

    expect(barra).toHaveAttribute("data-abajo");
  });

  it("mientras viaja no recibe toques, y al llegar vuelve a recibirlos", () => {
    const viaje = {} as Animation;
    const enCurso: Animation[] = [];
    Object.assign(barra, {
      animate: () => (enCurso.push(viaje), viaje),
      getAnimations: () => enCurso,
      getBoundingClientRect: () => ({ top: barra.hasAttribute("data-abajo") ? 700 : 10 }),
    });
    renderHook(() => useBarraQueBaja({ current: barra }));

    desplazarA(BAJA_DESDE + 1);
    expect(barra).toHaveAttribute("data-viajando");
    enCurso.pop();
    viaje.onfinish?.({} as AnimationPlaybackEvent);

    expect(barra).not.toHaveAttribute("data-viajando");
  });

  it("deja de mirar el desplazamiento al desmontarse", () => {
    const { unmount } = renderHook(() => useBarraQueBaja({ current: barra }));
    unmount();

    desplazarA(BAJA_DESDE + 1);

    expect(barra).not.toHaveAttribute("data-abajo");
  });
});
