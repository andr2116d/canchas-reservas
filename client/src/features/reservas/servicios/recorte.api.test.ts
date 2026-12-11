import { afterEach, describe, expect, it, vi } from "vitest";
import { confirmarRecorte, preverRecorte } from "./recorte.api";

const responder = (cuerpo: unknown, status = 200) =>
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(cuerpo), { status }));

describe("recorte.api", () => {
  afterEach(() => vi.restoreAllMocks());

  it("consulta la previsión con la cantidad pedida y envía el pedido al confirmar", async () => {
    const fetch = responder({ cantidad: 2 });
    await expect(preverRecorte("7K3Q9X", 2)).resolves.toEqual({ tipo: "prevista", prevision: { cantidad: 2 } });
    expect(fetch.mock.calls[0][0]).toBe("/api/recepcion/reservas/7K3Q9X/quitar-turnos?cantidad=2");

    await confirmarRecorte("7K3Q9X", { cantidad: 2, totalADevolver: "0.00", retenido: "80.00" });
    expect(JSON.parse(String(fetch.mock.calls[1][1]?.body))).toEqual({
      cantidad: 2,
      totalADevolver: "0.00",
      retenido: "80.00",
    });
  });

  it("cuando el server devuelve 409 con nueva previsión la expone como cambio", async () => {
    responder({ mensaje: "Cambió.", datos: { prevision: { cantidad: 1, retenido: "40.00" } } }, 409);
    await expect(confirmarRecorte("7K3Q9X", { cantidad: 1, totalADevolver: "0.00", retenido: "0.00" })).resolves.toEqual({
      tipo: "cambio",
      mensaje: "Cambió.",
      prevision: { cantidad: 1, retenido: "40.00" },
    });
  });
});
