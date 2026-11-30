import { afterEach, describe, expect, it, vi } from "vitest";
import { consultarReubicacion, reubicarReserva } from "./reubicacion.api";

describe("reubicacion.api", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("pide las opciones de la reserva por su código", async () => {
    const pedir = vi.fn().mockResolvedValue(new Response(JSON.stringify({ reserva: {}, canchas: [] }), { status: 200 }));
    vi.stubGlobal("fetch", pedir);

    const respuesta = await consultarReubicacion("7K3Q9X", new AbortController().signal);

    expect(respuesta.tipo).toBe("aceptado");
    expect(pedir).toHaveBeenCalledWith("/api/recepcion/reservas/7K3Q9X/reubicacion", expect.objectContaining({ method: "GET" }));
  });

  it("envía la cancha y el motivo", async () => {
    const pedir = vi.fn().mockResolvedValue(new Response(JSON.stringify({ tipo: "reubicada" }), { status: 200 }));
    vi.stubGlobal("fetch", pedir);

    await reubicarReserva("7K3Q9X", 2, "Se rompió el arco de la Cancha 1.");

    expect(pedir).toHaveBeenCalledWith(
      "/api/recepcion/reservas/7K3Q9X/reubicacion",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ canchaId: 2, motivo: "Se rompió el arco de la Cancha 1." }) }),
    );
  });

  it("devuelve el rechazo con su mensaje cuando la cancha se ocupó", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ mensaje: "La Cancha 2 ya se ocupó en ese horario.", errores: {} }), { status: 409 })));

    const respuesta = await reubicarReserva("7K3Q9X", 2, "Se rompió el arco de la Cancha 1.");

    expect(respuesta).toMatchObject({ tipo: "rechazado", estado: 409, mensaje: "La Cancha 2 ya se ocupó en ese horario." });
  });
});
