import { beforeEach, describe, expect, it, vi } from "vitest";
import { enviarJson } from "@/compartido/api/enviar-json";
import { guardarTope } from "./tope-de-turnos.api";

vi.mock("@/compartido/api/enviar-json", () => ({ enviarJson: vi.fn() }));

const pedido = { turnos: "6", versionLeida: 3 };

describe("guardarTope", () => {
  beforeEach(() => vi.resetAllMocks());

  it("envía los turnos y la versión que se editó, y dice si cambió", async () => {
    vi.mocked(enviarJson).mockResolvedValue({ tipo: "aceptado", cuerpo: { cambio: true, vigente: { turnos: 6, version: 4 } } });

    await expect(guardarTope(pedido)).resolves.toEqual({ tipo: "guardado", cambio: true, version: 4 });
    expect(enviarJson).toHaveBeenCalledWith("/api/tope-de-turnos", "PUT", pedido);
  });

  it("si otra persona lo cambió mientras se editaba, trae el tope vigente y su versión", async () => {
    vi.mocked(enviarJson).mockResolvedValue({
      tipo: "rechazado",
      estado: 409,
      mensaje: "El tope cambió mientras se editaba: ahora es de 2 turnos. Revísalo y guarda otra vez.",
      errores: { turnos: "El tope cambió mientras se editaba: ahora es de 2 turnos. Revísalo y guarda otra vez." },
      datos: { turnos: 2, version: 5 },
    });

    await expect(guardarTope(pedido)).resolves.toEqual({
      tipo: "cambio-mientras-se-editaba",
      turnos: 2,
      version: 5,
      errores: { turnos: "El tope cambió mientras se editaba: ahora es de 2 turnos. Revísalo y guarda otra vez." },
    });
  });

  it("un dato rechazado se marca en su campo y sin conexión da un mensaje general", async () => {
    vi.mocked(enviarJson).mockResolvedValueOnce({ tipo: "rechazado", estado: 400, mensaje: "Revisa", errores: { turnos: "Usa un número entero de turnos, de 1 a 24." } });
    vi.mocked(enviarJson).mockResolvedValueOnce({ tipo: "sin-conexion", mensaje: "Sin conexión" });

    await expect(guardarTope(pedido)).resolves.toEqual({ tipo: "datos-rechazados", errores: { turnos: "Usa un número entero de turnos, de 1 a 24." } });
    await expect(guardarTope(pedido)).resolves.toEqual({ tipo: "error", mensaje: "Sin conexión" });
  });
});
