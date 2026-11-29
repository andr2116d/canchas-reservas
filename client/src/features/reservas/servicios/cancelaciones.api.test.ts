import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buscarReservasDelCliente,
  cancelarEnRecepcion,
  consultarEmergencias,
  consultarPorDevolver,
  habilitarCredito,
  preverEnRecepcion,
  registrarDevolucion,
} from "./cancelaciones.api";

const responder = (estado: number, cuerpo: unknown) =>
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(cuerpo), { status: estado }));
const ruta = (fetch: ReturnType<typeof responder>) => fetch.mock.calls[0][0];
const cuerpo = (fetch: ReturnType<typeof responder>) => JSON.parse(String(fetch.mock.calls[0][1]?.body));

describe("cancelaciones del personal", () => {
  afterEach(() => vi.restoreAllMocks());

  it("prevé con el motivo y confirma con todo lo que se mostró", async () => {
    const fetch = responder(200, { totalADevolver: "40.00" });
    await expect(preverEnRecepcion("7K3Q9X", "FALLA_DEL_LOCAL")).resolves.toEqual({ tipo: "prevista", prevision: { totalADevolver: "40.00" } });
    expect(ruta(fetch)).toBe("/api/recepcion/reservas/7K3Q9X/cancelacion?motivo=FALLA_DEL_LOCAL");
    vi.restoreAllMocks();

    const confirmar = responder(200, { estado: "CANCELADA" });
    const pedido = { motivo: "FALLA_DEL_LOCAL" as const, descripcion: "Se cortó la luz.", forma: "DINERO" as const, totalADevolver: "40.00" };
    await expect(cancelarEnRecepcion("7K3Q9X", pedido)).resolves.toEqual({ tipo: "cancelada" });
    expect(cuerpo(confirmar)).toEqual(pedido);
  });

  it("si el resultado cambió, trae el nuevo; si no se pudo, dice el motivo del campo", async () => {
    responder(409, { mensaje: "Lo que se devuelve cambió.", errores: {}, datos: { prevision: { totalADevolver: "0.00" } } });
    await expect(cancelarEnRecepcion("7K3Q9X", { motivo: "A_PEDIDO_DEL_CLIENTE", totalADevolver: "40.00" })).resolves.toMatchObject({ tipo: "cambio" });
    vi.restoreAllMocks();

    responder(400, { mensaje: "Revisa los datos.", errores: { descripcion: "Describe la falla del local en 10 a 300 caracteres." } });
    await expect(cancelarEnRecepcion("7K3Q9X", { motivo: "FALLA_DEL_LOCAL", totalADevolver: "40.00" })).resolves.toEqual({
      tipo: "rechazada",
      errores: { descripcion: "Describe la falla del local en 10 a 300 caracteres." },
      mensaje: "Revisa los datos.",
    });
  });

  it("consulta lo pendiente y las reservas afectadas por una emergencia", async () => {
    const fetch = responder(200, { porDevolver: [] });
    await expect(consultarPorDevolver()).resolves.toEqual({ tipo: "consultado", valor: { porDevolver: [] } });
    expect(ruta(fetch)).toBe("/api/compensaciones");
    vi.restoreAllMocks();

    const emergencias = responder(200, { afectadas: [] });
    await consultarEmergencias();
    expect(ruta(emergencias)).toBe("/api/compensaciones/emergencias");
  });

  it("registra una devolución y habilita un crédito", async () => {
    const fetch = responder(200, { estado: "PARCIAL" });
    await expect(registrarDevolucion("7K3Q9X", { monto: "10", metodo: "EFECTIVO" })).resolves.toEqual({ tipo: "aceptado", cuerpo: { estado: "PARCIAL" } });
    expect(ruta(fetch)).toBe("/api/compensaciones/7K3Q9X/devoluciones");
    vi.restoreAllMocks();

    const credito = responder(200, { estado: "HABILITADO" });
    await habilitarCredito("7K3Q9X");
    expect(ruta(credito)).toBe("/api/compensaciones/7K3Q9X/credito");
  });

  it("busca las reservas de un cliente por documento o por celular", async () => {
    const fetch = responder(200, { clientes: [] });

    await buscarReservasDelCliente({ por: "celular", tipoDocumento: "DNI", numeroDocumento: "", celular: "987654321" });

    expect(ruta(fetch)).toBe("/api/compensaciones/clientes");
    expect(cuerpo(fetch)).toEqual({ celular: "987654321" });
  });
});
