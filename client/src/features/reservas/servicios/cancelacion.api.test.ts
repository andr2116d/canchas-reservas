import { afterEach, describe, expect, it, vi } from "vitest";
import { cancelarReserva, preverCancelacion } from "./cancelacion.api";

const responder = (estado: number, cuerpo: unknown) =>
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(cuerpo), { status: estado }));
const PREVISION = { pagado: "40.00", desdeHoras: 24, porcentaje: 100, formas: ["DINERO", "CREDITO"], devolucionDelAnticipo: "40.00", excedente: "0.00", retenido: "0.00", totalADevolver: "40.00" };

describe("preverCancelacion", () => {
  afterEach(() => vi.restoreAllMocks());

  it("pide lo que pasaría al cancelar la reserva", async () => {
    const fetch = responder(200, PREVISION);

    await expect(preverCancelacion("7K3Q9X")).resolves.toEqual({ tipo: "prevista", prevision: PREVISION });
    expect(fetch.mock.calls[0][0]).toBe("/api/reservas/7K3Q9X/cancelacion");
  });

  it("si ya no se puede cancelar, dice por qué", async () => {
    responder(409, { mensaje: "La reserva ya empezó: ya no se puede cancelar.", errores: {} });

    await expect(preverCancelacion("7K3Q9X")).resolves.toEqual({ tipo: "error", mensaje: "La reserva ya empezó: ya no se puede cancelar." });
  });
});

describe("cancelarReserva", () => {
  afterEach(() => vi.restoreAllMocks());

  it("confirma con la forma elegida y el total que se mostró", async () => {
    const fetch = responder(200, { codigo: "7K3Q9X", estado: "CANCELADA" });

    await expect(cancelarReserva("7K3Q9X", { forma: "CREDITO", totalADevolver: "40.00" })).resolves.toEqual({ tipo: "cancelada" });
    expect(fetch.mock.calls[0][0]).toBe("/api/reservas/7K3Q9X/cancelacion");
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({ forma: "CREDITO", totalADevolver: "40.00" });
  });

  it("si lo que se devuelve cambió, trae el resultado nuevo", async () => {
    responder(409, { mensaje: "Lo que se devuelve cambió. Revisa los montos nuevos y confirma otra vez.", errores: {}, datos: { prevision: PREVISION } });

    await expect(cancelarReserva("7K3Q9X", { totalADevolver: "0.00" })).resolves.toEqual({
      tipo: "cambio",
      mensaje: "Lo que se devuelve cambió. Revisa los montos nuevos y confirma otra vez.",
      prevision: PREVISION,
    });
  });

  it("si no se pudo, da el motivo del campo o el general", async () => {
    responder(400, { mensaje: "Revisa los datos marcados.", errores: { forma: "Elige cómo recibir la devolución." } });

    await expect(cancelarReserva("7K3Q9X", { totalADevolver: "40.00" })).resolves.toEqual({ tipo: "error", mensaje: "Elige cómo recibir la devolución." });
  });
});
