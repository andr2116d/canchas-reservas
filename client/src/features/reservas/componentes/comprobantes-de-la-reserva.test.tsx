import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listarComprobantes } from "../servicios/comprobantes.api";
import { ComprobantesDeLaReserva } from "./comprobantes-de-la-reserva";

vi.mock("../servicios/comprobantes.api", async (original) => ({ ...(await original()), listarComprobantes: vi.fn() }));

const BOLETA = { id: 4, tipo: "BOLETA" as const, serie: "B001", numero: 12, total: "30.00", emitidoEn: "2026-12-04T20:30:00.000Z", estado: "ACEPTADO" as const };

describe("ComprobantesDeLaReserva", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
  });
  afterEach(() => vi.useRealTimers());

  it("lista cada comprobante validado por SUNAT con su descarga en PDF y en XML", async () => {
    vi.mocked(listarComprobantes).mockResolvedValue([BOLETA]);

    render(<ComprobantesDeLaReserva codigo="7K3Q9X" pagado="30.00" />);
    await act(async () => {});

    expect(screen.getByText("Boleta de venta electrónica B001-00000012")).toBeInTheDocument();
    expect(screen.getByText("S/ 30.00 · Validado por SUNAT")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Descargar PDF" })).toHaveAttribute("href", "/api/reservas/7K3Q9X/comprobantes/4/pdf");
    expect(screen.getByRole("link", { name: "XML" })).toHaveAttribute("href", "/api/reservas/7K3Q9X/comprobantes/4/xml");
  });

  it("si ya se pagó y aún no hay comprobante, vuelve a preguntar hasta que aparece", async () => {
    vi.mocked(listarComprobantes).mockResolvedValueOnce([]).mockResolvedValue([BOLETA]);

    render(<ComprobantesDeLaReserva codigo="7K3Q9X" pagado="30.00" />);
    await act(async () => {});
    expect(screen.queryByRole("heading", { name: "Comprobantes" })).not.toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(5_000));

    expect(screen.getByRole("heading", { name: "Comprobantes" })).toBeInTheDocument();
  });

  it("sin nada pagado no vuelve a preguntar", async () => {
    vi.mocked(listarComprobantes).mockResolvedValue([]);

    render(<ComprobantesDeLaReserva codigo="7K3Q9X" pagado="0.00" />);
    await act(() => vi.advanceTimersByTimeAsync(30_000));

    expect(listarComprobantes).toHaveBeenCalledTimes(1);
  });
});
