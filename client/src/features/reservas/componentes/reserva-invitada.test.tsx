import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import { miReservaDePrueba } from "../../../../test/features/reservas/mi-reserva-de-prueba";
import {
  abrirReservaInvitada,
  consultarReservaInvitada,
  vincularReservaInvitada,
} from "../servicios/reserva-invitada.api";
import { ReservaInvitada } from "./reserva-invitada";

vi.mock("../servicios/reserva-invitada.api", () => ({
  abrirReservaInvitada: vi.fn(),
  consultarReservaInvitada: vi.fn(),
  vincularReservaInvitada: vi.fn(),
}));
vi.mock("./reserva-separada", () => ({
  ReservaSeparada: ({ reserva }: { reserva: { codigo: string } }) => <div>Reserva {reserva.codigo}</div>,
}));

const CLAVE = "A".repeat(43);

beforeEach(() => {
  vi.resetAllMocks();
  window.history.replaceState(null, "", "/reserva-invitada/7K3Q9X");
});

describe("ReservaInvitada", () => {
  it("abre la sesión con la clave del fragmento, la borra de la dirección y muestra la reserva", async () => {
    window.history.replaceState(null, "", `/reserva-invitada/7K3Q9X#${CLAVE}`);
    vi.mocked(abrirReservaInvitada).mockResolvedValue({ tipo: "abierta" });
    vi.mocked(consultarReservaInvitada).mockResolvedValue({ tipo: "lista", reserva: miReservaDePrueba() });

    render(<ReservaInvitada codigo="7K3Q9X" direccion={null} tieneCuentaJugador={false} />, { wrapper: ProveedorDeAvisos });

    expect(await screen.findByText("Reserva 7K3Q9X")).toBeInTheDocument();
    expect(abrirReservaInvitada).toHaveBeenCalledWith("7K3Q9X", CLAVE);
    expect(window.location.hash).toBe("");
  });

  it("si hay sesión de jugador, ofrece guardar la reserva en Mis reservas", async () => {
    vi.mocked(consultarReservaInvitada).mockResolvedValue({ tipo: "lista", reserva: miReservaDePrueba() });
    vi.mocked(vincularReservaInvitada).mockResolvedValue({ tipo: "vinculada" });
    const persona = userEvent.setup();

    render(<ReservaInvitada codigo="7K3Q9X" direccion={null} tieneCuentaJugador />, { wrapper: ProveedorDeAvisos });

    await screen.findByText("Reserva 7K3Q9X");
    await persona.click(screen.getByRole("button", { name: "Guardar en Mis reservas" }));

    await waitFor(() => expect(vincularReservaInvitada).toHaveBeenCalledWith("7K3Q9X"));
    expect(await screen.findByRole("link", { name: /Ver en Mis reservas/ })).toHaveAttribute("href", "/inicio/mis-reservas/7K3Q9X");
  });

  it("sin clave ni acceso vigente explica que se abra el enlace privado del correo", async () => {
    vi.mocked(consultarReservaInvitada).mockResolvedValue({ tipo: "sin-acceso" });

    render(<ReservaInvitada codigo="7K3Q9X" direccion={null} tieneCuentaJugador={false} />, { wrapper: ProveedorDeAvisos });

    expect(await screen.findByRole("heading", { name: /Abre tu enlace privado/ })).toBeInTheDocument();
  });
});
