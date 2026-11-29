import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import { consultarEmergencias, consultarPorDevolver } from "../../servicios/cancelaciones.api";
import { SeccionDeCancelaciones } from "./seccion-de-cancelaciones";

vi.mock("../../servicios/cancelaciones.api", () => ({ consultarPorDevolver: vi.fn(), consultarEmergencias: vi.fn(), buscarReservasDelCliente: vi.fn() }));

describe("SeccionDeCancelaciones", () => {
  it("abre en lo pendiente con su contador y cambia de pestaña", async () => {
    const usuario = userEvent.setup();
    vi.mocked(consultarPorDevolver).mockResolvedValue({ tipo: "consultado", valor: { porDevolver: [] } });
    vi.mocked(consultarEmergencias).mockResolvedValue({ tipo: "consultado", valor: { afectadas: [] } });
    render(<SeccionDeCancelaciones panel="/recepcion" />, { wrapper: ProveedorDeAvisos });

    expect(await screen.findByText("No hay devoluciones ni créditos pendientes.")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Por devolver" })).toHaveAttribute("aria-selected", "true");

    await usuario.click(screen.getByRole("tab", { name: "Por emergencia" }));
    expect(await screen.findByText("Ninguna reserva por jugar se cruza con un bloqueo de emergencia.")).toBeInTheDocument();

    await usuario.click(screen.getByRole("tab", { name: "Buscar cliente" }));
    expect(screen.getByRole("button", { name: "Buscar" })).toBeInTheDocument();
  });
});
