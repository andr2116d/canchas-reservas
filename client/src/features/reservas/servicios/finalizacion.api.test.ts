import { afterEach, describe, expect, it, vi } from "vitest";
import { confirmarCierre, revisarCierre } from "./finalizacion.api";

const responder = (cuerpo: unknown) => vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(cuerpo), { status: 200 }));

describe("finalización del turno", () => {
  afterEach(() => vi.restoreAllMocks());

  it("revisa la reserva y confirma el cierre con la hora real si se indicó", async () => {
    const fetch = responder({ faltantes: {} });
    await expect(revisarCierre("7K3Q9X")).resolves.toMatchObject({ tipo: "aceptado" });
    expect(fetch.mock.calls[0][0]).toBe("/api/recepcion/reservas/7K3Q9X/finalizacion");

    await confirmarCierre("7K3Q9X", "2026-12-05T20:05:00-05:00");
    expect(JSON.parse(String(fetch.mock.calls[1][1]?.body))).toEqual({ finReal: "2026-12-05T20:05:00-05:00" });

    await confirmarCierre("7K3Q9X", { liberarTurnos: true, liberarDesde: "2026-12-06T00:00:00.000Z" });
    expect(JSON.parse(String(fetch.mock.calls[2][1]?.body))).toEqual({
      liberarTurnos: true,
      liberarDesde: "2026-12-06T00:00:00.000Z",
    });
  });
});
