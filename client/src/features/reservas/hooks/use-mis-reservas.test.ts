import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { miReservaDePrueba } from "../../../../test/features/reservas/mi-reserva-de-prueba";
import { misReservasDePrueba } from "../../../../test/features/reservas/mis-reservas-de-prueba";
import { escucharAvisos } from "@/compartido/avisos/canal-de-avisos";
import { consultarMiReservaEnVivo, consultarMisReservas } from "../servicios/mis-reservas.api";
import { useMiReservaEnVivo, useMisReservas } from "./use-mis-reservas";

vi.mock("@/compartido/avisos/canal-de-avisos", () => ({ escucharAvisos: vi.fn() }));
vi.mock("../servicios/mis-reservas.api", async (original) => ({
  ...(await original<typeof import("../servicios/mis-reservas.api")>()),
  consultarMisReservas: vi.fn(),
  consultarMiReservaEnVivo: vi.fn(),
}));

describe("useMisReservas", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(escucharAvisos).mockReturnValue(() => undefined);
    vi.mocked(consultarMisReservas).mockResolvedValue({ tipo: "consultado", valor: misReservasDePrueba() });
  });

  it("pide la página del historial elegida", async () => {
    const { result } = renderHook(() => useMisReservas(2));

    await waitFor(() => expect(result.current.misReservas).toBeDefined());
    expect(consultarMisReservas).toHaveBeenCalledWith(2, expect.any(AbortSignal));
  });

  it("vuelve a pedir cuando el canal de la persona avisa un cambio en sus reservas", async () => {
    const { result } = renderHook(() => useMisReservas(1));
    await waitFor(() => expect(result.current.misReservas).toBeDefined());
    vi.mocked(consultarMisReservas).mockClear();
    const [alCambiar, evento] = vi.mocked(escucharAvisos).mock.lastCall!;

    await act(async () => alCambiar());

    expect(evento).toBe("reservas");
    await waitFor(() => expect(consultarMisReservas).toHaveBeenCalledTimes(1));
  });

  it("si la consulta falla, dice por qué", async () => {
    vi.mocked(consultarMisReservas).mockResolvedValue({ tipo: "error", mensaje: "No hay conexión." });

    const { result } = renderHook(() => useMisReservas(1));

    await waitFor(() => expect(result.current.error).toBe("No hay conexión."));
  });
});

describe("useMiReservaEnVivo", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(escucharAvisos).mockReturnValue(() => undefined);
  });

  it("muestra la reserva que llegó del server mientras pide la actual", () => {
    vi.mocked(consultarMiReservaEnVivo).mockReturnValue(new Promise(() => undefined));

    const { result } = renderHook(() => useMiReservaEnVivo(miReservaDePrueba()));

    expect(result.current.reserva.estado).toBe("PENDIENTE_DE_PAGO");
  });

  it("cuando cambia su reserva, se ve el estado nuevo", async () => {
    vi.mocked(consultarMiReservaEnVivo).mockResolvedValue({ tipo: "consultado", valor: miReservaDePrueba({ estado: "CONFIRMADA" }) });

    const { result } = renderHook(() => useMiReservaEnVivo(miReservaDePrueba()));

    await waitFor(() => expect(result.current.reserva.estado).toBe("CONFIRMADA"));
    expect(consultarMiReservaEnVivo).toHaveBeenCalledWith("7K3Q9X", expect.any(AbortSignal));
  });
});
