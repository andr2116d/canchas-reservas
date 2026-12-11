import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import { miReservaDePrueba } from "../../../../test/features/reservas/mi-reserva-de-prueba";
import { vistaDelPagoDePrueba } from "../../../../test/features/reservas/vista-del-pago-de-prueba";
import { consultarPago, pagarReserva } from "../servicios/pago.api";
import { PagoEnLinea } from "./pago-en-linea";

vi.mock("../servicios/pago.api", async (original) => ({ ...(await original()), consultarPago: vi.fn(), pagarReserva: vi.fn(), verificarQr: vi.fn() }));

const RESERVA = miReservaDePrueba({ estado: "PENDIENTE_DE_PAGO", acciones: ["PAGAR_ADELANTO", "CANCELAR"] });

afterEach(() => vi.resetAllMocks());

describe("PagoEnLinea en una reserva sin cuenta", () => {
  it("propone boleta sin documento por defecto hasta S/ 700.00 y la envía al pagar", async () => {
    vi.mocked(consultarPago).mockResolvedValue({ tipo: "vista", vista: vistaDelPagoDePrueba({ invitada: true }) });
    vi.mocked(pagarReserva).mockResolvedValue({
      tipo: "resuelto",
      resultado: { codigo: "7K3Q9X", estado: "CONFIRMADA", aprobado: true, mensaje: null, pideAutenticacion: false },
    });
    const usuario = userEvent.setup();

    render(<PagoEnLinea reserva={RESERVA} />, { wrapper: ProveedorDeAvisos });
    await screen.findByText("¿Cuánto pagas ahora?");

    expect(screen.getByRole("radio", { name: /Boleta sin documento/ })).toBeChecked();
    await usuario.click(screen.getByRole("checkbox", { name: /Acepto la regla de cancelación/ }));
    await usuario.click(screen.getByRole("button", { name: /Simular pago aprobado/ }));

    expect(pagarReserva).toHaveBeenCalledWith("7K3Q9X", expect.objectContaining({ boletaSinDocumento: true }));
  });

  it("si el invitado elige boleta a su nombre o supera S/ 700.00, pide documento y lo envía cifrable", async () => {
    vi.mocked(consultarPago).mockResolvedValue({
      tipo: "vista",
      vista: vistaDelPagoDePrueba({ invitada: true, falta: { ADELANTO: "720.00", TOTAL: "1440.00" } }),
    });
    vi.mocked(pagarReserva).mockResolvedValue({
      tipo: "resuelto",
      resultado: { codigo: "7K3Q9X", estado: "CONFIRMADA", aprobado: true, mensaje: null, pideAutenticacion: false },
    });
    const usuario = userEvent.setup();

    render(<PagoEnLinea reserva={RESERVA} />, { wrapper: ProveedorDeAvisos });
    await screen.findByText("¿Cuánto pagas ahora?");

    expect(screen.getByRole("radio", { name: /Boleta a mi nombre/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: /Boleta sin documento/ })).toBeDisabled();
    await usuario.click(screen.getByRole("checkbox", { name: /Acepto la regla de cancelación/ }));
    await usuario.click(screen.getByRole("button", { name: /Simular pago aprobado/ }));

    expect(screen.getByText("Ingresa tu número de documento.")).toBeInTheDocument();
    expect(pagarReserva).not.toHaveBeenCalled();

    await usuario.type(screen.getByLabelText(/^Número de documento/), "71234567");
    await usuario.click(screen.getByRole("button", { name: /Simular pago aprobado/ }));

    expect(pagarReserva).toHaveBeenCalledWith(
      "7K3Q9X",
      expect.objectContaining({
        boletaSinDocumento: false,
        documentoDeBoleta: { tipo: "DNI", numero: "71234567" },
      }),
    );
  });
});
