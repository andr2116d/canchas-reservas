import { beforeEach, describe, expect, it, vi } from "vitest";
import { guardarVersion } from "@/compartido/api/guardar-version";
import { guardarVentanaDeLlegada } from "./ventana-de-llegada.api";

vi.mock("@/compartido/api/guardar-version", () => ({ guardarVersion: vi.fn() }));

describe("guardarVentanaDeLlegada", () => {
  beforeEach(() => vi.resetAllMocks());

  it("envía los minutos escritos como números enteros", async () => {
    vi.mocked(guardarVersion).mockResolvedValue({ tipo: "guardado", cambio: true, version: null });

    const resultado = await guardarVentanaDeLlegada({ minutosAntes: "30", minutosDespues: "0" });

    expect(guardarVersion).toHaveBeenCalledWith("/api/ventana-de-llegada", { minutosAntes: 30, minutosDespues: 0 });
    expect(resultado).toEqual({ tipo: "guardado", cambio: true, version: null });
  });
});
