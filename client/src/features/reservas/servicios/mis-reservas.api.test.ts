import { afterEach, describe, expect, it, vi } from "vitest";
import { escucharAvisos } from "@/compartido/avisos/canal-de-avisos";
import { consultarMiReservaEnVivo, consultarMisReservas, escucharMisReservas } from "./mis-reservas.api";

vi.mock("@/compartido/avisos/canal-de-avisos", () => ({ escucharAvisos: vi.fn(() => () => undefined) }));

const responder = (estado: number, cuerpo: unknown) =>
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(cuerpo), { status: estado }));

describe("consultarMisReservas", () => {
  afterEach(() => vi.restoreAllMocks());

  it("pide la página del historial; la primera va sin página", async () => {
    const fetch = responder(200, { proximas: [] });

    await consultarMisReservas(1);
    await consultarMisReservas(3);

    expect(fetch.mock.calls.map(([ruta]) => ruta)).toEqual(["/api/reservas", "/api/reservas?pagina=3"]);
  });

  it("devuelve las reservas consultadas", async () => {
    responder(200, { proximas: [] });

    await expect(consultarMisReservas(1)).resolves.toEqual({ tipo: "consultado", valor: { proximas: [] } });
  });

  it("explica qué página no sirve", async () => {
    responder(400, { mensaje: "Revisa los datos marcados.", errores: { pagina: "Elige una página del 1 al 100000." } });

    await expect(consultarMisReservas(0)).resolves.toEqual({ tipo: "error", mensaje: "Elige una página del 1 al 100000." });
  });
});

describe("consultarMiReservaEnVivo", () => {
  afterEach(() => vi.restoreAllMocks());

  it("pide la reserva por su código", async () => {
    const fetch = responder(200, { codigo: "7K3Q9X" });

    await expect(consultarMiReservaEnVivo("7K3Q9X")).resolves.toEqual({ tipo: "consultado", valor: { codigo: "7K3Q9X" } });
    expect(fetch.mock.calls[0][0]).toBe("/api/reservas/7K3Q9X");
  });

  it("si ya no se puede ver, lo dice", async () => {
    responder(404, { mensaje: "No encontramos esa reserva." });

    await expect(consultarMiReservaEnVivo("7K3Q9X")).resolves.toEqual({ tipo: "error", mensaje: "No encontramos esa reserva." });
  });
});

describe("escucharMisReservas", () => {
  it("oye el evento «reservas» del canal de la persona", () => {
    const alCambiar = vi.fn();

    escucharMisReservas({ alCambiar, alCambiarConexion: vi.fn() });

    expect(escucharAvisos).toHaveBeenCalledWith(alCambiar, "reservas");
  });
});
