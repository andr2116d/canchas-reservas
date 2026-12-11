import { beforeEach, describe, expect, it, vi } from "vitest";
import { enviarJson } from "./enviar-json";
import { guardarVersion } from "./guardar-version";

vi.mock("./enviar-json", () => ({ enviarJson: vi.fn() }));

const conflicto = "El plazo cambió mientras se editaba: ahora es de 45 minutos. Revísalo y guarda otra vez.";

describe("guardarVersion", () => {
  beforeEach(() => vi.resetAllMocks());

  it("envía los datos con PUT y dice si cambió y qué versión rige", async () => {
    vi.mocked(enviarJson).mockResolvedValue({ tipo: "aceptado", cuerpo: { cambio: true, vigente: { minutos: 30, version: 4 } } });

    await expect(guardarVersion("/api/plazo-de-pago", { minutos: "30", versionLeida: 3 })).resolves.toEqual({ tipo: "guardado", cambio: true, version: 4 });
    expect(enviarJson).toHaveBeenCalledWith("/api/plazo-de-pago", "PUT", { minutos: "30", versionLeida: 3 });
  });

  it("sin versión vigente (sigue la de por defecto) la versión es vacía", async () => {
    vi.mocked(enviarJson).mockResolvedValue({ tipo: "aceptado", cuerpo: { cambio: false, vigente: null } });

    await expect(guardarVersion("/api/plazo-de-pago", {})).resolves.toEqual({ tipo: "guardado", cambio: false, version: null });
  });

  it("si otra persona la cambió, trae su versión, el mensaje y el campo", async () => {
    vi.mocked(enviarJson).mockResolvedValue({ tipo: "rechazado", estado: 409, mensaje: conflicto, errores: { minutos: conflicto }, datos: { minutos: 45, version: 5 } });

    await expect(guardarVersion("/api/plazo-de-pago", {})).resolves.toEqual({ tipo: "cambio-mientras-se-editaba", version: 5, mensaje: conflicto, errores: { minutos: conflicto } });
  });

  it("un 409 sin versión en sus datos es un rechazo común", async () => {
    vi.mocked(enviarJson).mockResolvedValue({ tipo: "rechazado", estado: 409, mensaje: "Ya existe.", errores: {} });

    await expect(guardarVersion("/api/datos-del-local", {})).resolves.toEqual({ tipo: "error", mensaje: "Ya existe." });
  });

  it("un dato rechazado se marca en su campo y sin conexión da un mensaje general", async () => {
    vi.mocked(enviarJson).mockResolvedValueOnce({ tipo: "rechazado", estado: 400, mensaje: "Revisa", errores: { minutos: "De 1 a 1440." } });
    vi.mocked(enviarJson).mockResolvedValueOnce({ tipo: "sin-conexion", mensaje: "Sin conexión" });

    await expect(guardarVersion("/api/plazo-de-pago", {})).resolves.toEqual({ tipo: "datos-rechazados", errores: { minutos: "De 1 a 1440." } });
    await expect(guardarVersion("/api/plazo-de-pago", {})).resolves.toEqual({ tipo: "error", mensaje: "Sin conexión" });
  });
});
