import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { enviarJson } from "@/compartido/api/enviar-json";
import { IncidenciasDeCaja } from "./incidencias-de-caja";

vi.mock("@/compartido/api/enviar-json", () => ({ enviarJson: vi.fn() }));

const DEVOLUCION = {
  id: 12,
  reserva: "7K3Q9X",
  cancha: "Cancha 1",
  inicio: "2026-12-12T23:00:00.000Z",
  titular: "Ana Pérez",
  medio: "TARJETA",
  motivo: "CANCELACION",
  monto: "30.00",
  intentos: 10,
  ultimoIntentoEn: "2026-12-11T15:30:00.000Z",
  mensaje: "Culqi rechazó por falta de ventas en tránsito.",
};

const COMPROBANTE = {
  id: 34,
  tipo: "BOLETA",
  numero: "B001-00000014",
  reserva: "9M2W4P",
  titular: "Luis Gómez",
  total: "60.00",
  estado: "RECHAZADO" as const,
  codigoDeRespuesta: "2324",
  mensajeDeRespuesta: "El RUC del emisor no está activo.",
  intentos: 1,
  ultimoIntentoEn: "2026-12-11T16:00:00.000Z",
};

describe("IncidenciasDeCaja", () => {
  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it("avisa claramente cuando no hay devoluciones fallidas ni comprobantes rechazados", async () => {
    vi.mocked(enviarJson).mockResolvedValue({
      tipo: "aceptado",
      cuerpo: { devolucionesFallidas: [], comprobantesRechazados: [], total: 0 },
    });

    render(<IncidenciasDeCaja />);

    expect(await screen.findByText("No hay devoluciones fallidas ni comprobantes rechazados por SUNAT.")).toBeInTheDocument();
  });

  it("muestra devoluciones fallidas y comprobantes rechazados con motivo y permite reintentar cada uno", async () => {
    const usuario = userEvent.setup();
    const alCambiarTotal = vi.fn();
    vi.mocked(enviarJson)
      .mockResolvedValueOnce({
        tipo: "aceptado",
        cuerpo: { devolucionesFallidas: [DEVOLUCION], comprobantesRechazados: [COMPROBANTE], total: 2 },
      })
      .mockResolvedValueOnce({
        tipo: "aceptado",
        cuerpo: { id: 12, estado: "DEVUELTA", mensaje: null },
      })
      .mockResolvedValueOnce({
        tipo: "aceptado",
        cuerpo: { devolucionesFallidas: [], comprobantesRechazados: [COMPROBANTE], total: 1 },
      })
      .mockResolvedValueOnce({
        tipo: "aceptado",
        cuerpo: { id: 34, estado: "ACEPTADO", codigo: "0", mensaje: "Aceptado" },
      })
      .mockResolvedValueOnce({
        tipo: "aceptado",
        cuerpo: { devolucionesFallidas: [], comprobantesRechazados: [], total: 0 },
      });

    render(<IncidenciasDeCaja alCambiarTotal={alCambiarTotal} />);

    expect(await screen.findByText(/Culqi rechazó por falta de ventas en tránsito/)).toBeInTheDocument();
    expect(screen.getByText(/B001-00000014/)).toBeInTheDocument();
    expect(screen.getByText(/2324 · El RUC del emisor no está activo/)).toBeInTheDocument();
    expect(alCambiarTotal).toHaveBeenCalledWith(2);

    await usuario.click(screen.getByRole("button", { name: /Reintentar devolución de 7K3Q9X/i }));
    expect(await screen.findByRole("status")).toHaveTextContent("Devolución en línea completada.");
    expect(enviarJson).toHaveBeenCalledWith("/api/administracion/caja/incidencias/devoluciones/12/reintento", "POST");

    await usuario.click(screen.getByRole("button", { name: /Reintentar envío de B001-00000014/i }));
    expect(await screen.findByRole("status")).toHaveTextContent("Comprobante B001-00000014 aceptado por SUNAT.");
    expect(enviarJson).toHaveBeenCalledWith("/api/administracion/caja/incidencias/comprobantes/34/reintento", "POST");
    expect(alCambiarTotal).toHaveBeenLastCalledWith(0);
  });

  it("muestra el error si el reintento devuelve un rechazo del servidor", async () => {
    const usuario = userEvent.setup();
    vi.mocked(enviarJson)
      .mockResolvedValueOnce({
        tipo: "aceptado",
        cuerpo: { devolucionesFallidas: [], comprobantesRechazados: [COMPROBANTE], total: 1 },
      })
      .mockResolvedValueOnce({
        tipo: "rechazado",
        estado: 409,
        errores: {},
        mensaje: "El envío a SUNAT no está habilitado en este entorno.",
      });

    render(<IncidenciasDeCaja />);

    await usuario.click(await screen.findByRole("button", { name: /Reintentar envío de B001-00000014/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("El envío a SUNAT no está habilitado en este entorno.");
  });
});
