import { beforeEach, describe, expect, it, vi } from "vitest";
import { consultarApiPrivada } from "@/compartido/sesion/sesion.servidor";
import { consultarDashboard } from "./dashboard.servidor";

vi.mock("next/headers", () => ({ cookies: async () => ({ toString: () => "sesion=prueba" }) }));
vi.mock("@/compartido/sesion/sesion.servidor", () => ({ consultarApiPrivada: vi.fn() }));

describe("consultarDashboard", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each(["", "2024-13", "9999-01"])("pasa el mes %j al servidor y muestra su error", async (mes) => {
    const error = "Elige un mes válido.";
    vi.mocked(consultarApiPrivada).mockResolvedValueOnce(
      Response.json({ mensaje: "Revisa los datos marcados.", errores: { mes: error } }, { status: 400 }),
    );

    expect(await consultarDashboard({ periodo: "mes", mes })).toEqual({ error });
    expect(consultarApiPrivada).toHaveBeenCalledWith(
      `administracion/reportes/dashboard?periodo=mes&mes=${mes}`,
      "sesion=prueba",
    );
  });
});
