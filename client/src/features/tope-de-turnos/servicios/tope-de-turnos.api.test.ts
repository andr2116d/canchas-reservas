import { beforeEach, describe, expect, it, vi } from "vitest";
import { guardarVersion } from "@/compartido/api/guardar-version";
import { guardarTope } from "./tope-de-turnos.api";

vi.mock("@/compartido/api/guardar-version", () => ({ guardarVersion: vi.fn() }));

describe("guardarTope", () => {
  beforeEach(() => vi.resetAllMocks());

  it("envía los turnos y la versión que se editó", async () => {
    vi.mocked(guardarVersion).mockResolvedValue({ tipo: "guardado", cambio: true, version: 4 });

    await expect(guardarTope({ turnos: "6" }, 3)).resolves.toEqual({ tipo: "guardado", cambio: true, version: 4 });
    expect(guardarVersion).toHaveBeenCalledWith("/api/tope-de-turnos", { turnos: "6", versionLeida: 3 });
  });
});
