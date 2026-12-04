import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { verificarQr } from "../servicios/pago.api";
import { useQrPorPagar } from "./use-qr-por-pagar";

vi.mock("../servicios/pago.api", () => ({ verificarQr: vi.fn() }));

const respuesta = (esperaQr: boolean, aprobado = false) => ({
  tipo: "resuelto" as const,
  resultado: { codigo: "7K3Q9X", estado: aprobado ? "CONFIRMADA" : "PENDIENTE_DE_PAGO", aprobado, mensaje: null, pideAutenticacion: false, esperaQr },
});

describe("useQrPorPagar", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
  });
  afterEach(() => vi.useRealTimers());

  it("pregunta cada 4 segundos y avisa una vez cuando el QR se paga", async () => {
    vi.mocked(verificarQr).mockResolvedValueOnce(respuesta(true)).mockResolvedValue(respuesta(false, true));
    const alResolver = vi.fn();
    renderHook(() => useQrPorPagar("7K3Q9X", true, alResolver));

    await act(() => vi.advanceTimersByTimeAsync(4_000));
    expect(alResolver).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(4_000));

    expect(verificarQr).toHaveBeenCalledTimes(2);
    expect(alResolver).toHaveBeenCalledWith(expect.objectContaining({ aprobado: true, estado: "CONFIRMADA" }));
  });

  it("sin un QR esperando no pregunta nada", async () => {
    renderHook(() => useQrPorPagar("7K3Q9X", false, vi.fn()));

    await act(() => vi.advanceTimersByTimeAsync(20_000));

    expect(verificarQr).not.toHaveBeenCalled();
  });

  it("deja de preguntar al salir de la pantalla", async () => {
    vi.mocked(verificarQr).mockResolvedValue(respuesta(true));
    const { unmount } = renderHook(() => useQrPorPagar("7K3Q9X", true, vi.fn()));
    await act(() => vi.advanceTimersByTimeAsync(4_000));

    unmount();
    await act(() => vi.advanceTimersByTimeAsync(20_000));

    expect(verificarQr).toHaveBeenCalledTimes(1);
  });
});
