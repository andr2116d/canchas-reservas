import { beforeEach, describe, expect, it, vi } from "vitest";
import { enviarJson } from "@/compartido/api/enviar-json";
import { consultarRuc } from "./consulta-de-ruc.api";

vi.mock("@/compartido/api/enviar-json", () => ({ enviarJson: vi.fn() }));

describe("consultarRuc", () => {
  beforeEach(() => vi.resetAllMocks());

  it("consulta /api/consultas-de-ruc sin código de reserva y devuelve un RUC activo", async () => {
    vi.mocked(enviarJson).mockResolvedValue({
      tipo: "aceptado",
      cuerpo: {
        tipo: "encontrado",
        razonSocial: "DEPORTES DEL NORTE S.A.C.",
        direccion: "AV. LARCO 450, TRUJILLO",
        condicion: "HABIDO",
      },
    });

    const resultado = await consultarRuc("20131312955");

    expect(enviarJson).toHaveBeenCalledWith("/api/consultas-de-ruc", "POST", { ruc: "20131312955" });
    expect(resultado).toEqual({
      tipo: "encontrado",
      razonSocial: "DEPORTES DEL NORTE S.A.C.",
      direccion: "AV. LARCO 450, TRUJILLO",
      condicion: "HABIDO",
    });
  });

  it("usa la ruta de la reserva cuando hay código (para clientes con cuenta o sin cuenta)", async () => {
    vi.mocked(enviarJson).mockResolvedValue({
      tipo: "aceptado",
      cuerpo: { tipo: "inactivo", estado: "BAJA DEFINITIVA" },
    });

    const resultado = await consultarRuc("20100047218", "ABC123");

    expect(enviarJson).toHaveBeenCalledWith("/api/reservas/ABC123/consulta-de-ruc", "POST", { ruc: "20100047218" });
    expect(resultado).toEqual({ tipo: "inactivo", estado: "BAJA DEFINITIVA" });
  });

  it("interpreta no-encontrado y cae a no-disponible ante error de red o rechazo", async () => {
    vi.mocked(enviarJson).mockResolvedValueOnce({ tipo: "aceptado", cuerpo: { tipo: "no-encontrado" } });
    expect(await consultarRuc("20999999990")).toEqual({ tipo: "no-encontrado" });

    vi.mocked(enviarJson).mockResolvedValueOnce({ tipo: "sin-conexion", mensaje: "Sin conexión." });
    expect(await consultarRuc("20131312955")).toEqual({ tipo: "no-disponible" });

    vi.mocked(enviarJson).mockResolvedValueOnce({ tipo: "aceptado", cuerpo: { tipo: "raro" } });
    expect(await consultarRuc("20131312955")).toEqual({ tipo: "no-disponible" });
  });
});
