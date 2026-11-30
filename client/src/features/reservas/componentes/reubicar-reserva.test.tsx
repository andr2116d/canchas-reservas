import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { consultarReubicacion, type OpcionesDeReubicacion, reubicarReserva } from "../servicios/reubicacion.api";
import { ReubicarReserva } from "./reubicar-reserva";

vi.mock("../servicios/reubicacion.api", () => ({ consultarReubicacion: vi.fn(), reubicarReserva: vi.fn() }));

const MOTIVO = "Se rompió el arco de la Cancha 1.";
const RESERVA = { codigo: "7K3Q9X", estado: "CONFIRMADA", cliente: "Lucía Ramos Vega", cancha: "Cancha 1", fecha: "2026-11-28", desde: "19:00", hasta: "20:00" };
const CON_CANCHAS: OpcionesDeReubicacion = {
  reserva: RESERVA,
  canchas: [
    { id: 2, nombre: "Cancha 2", tieneIluminacion: true },
    { id: 3, nombre: "Cancha 3", tieneIluminacion: false },
  ],
};

function mostrar(opciones: OpcionesDeReubicacion) {
  vi.mocked(consultarReubicacion).mockResolvedValue({ tipo: "aceptado", cuerpo: opciones });
  render(<ReubicarReserva codigo="7K3Q9X" volverA="/recepcion" cancelarPorFalla="/recepcion/reservas/7K3Q9X/cancelacion?motivo=FALLA_DEL_LOCAL" />);
}

describe("ReubicarReserva", () => {
  beforeEach(() => vi.resetAllMocks());

  it("muestra la reserva, ofrece las canchas libres y aclara que no se cobra nada", async () => {
    mostrar(CON_CANCHAS);

    expect(await screen.findByText("Lucía Ramos Vega")).toBeInTheDocument();
    expect(screen.getByText("Cancha 1")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Cancha 2/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Cancha 3/ })).toBeInTheDocument();
    expect(screen.getByText("Solo con luz natural")).toBeInTheDocument();
    expect(screen.getByText(/No se cobra nada por el cambio/)).toBeInTheDocument();
    expect(screen.getByText(/El cliente lo verá en su reserva/)).toBeInTheDocument();
  });

  it("pide la cancha y un motivo de 10 a 300 caracteres antes de enviar", async () => {
    mostrar(CON_CANCHAS);

    await userEvent.click(await screen.findByRole("button", { name: "Reubicar reserva" }));

    expect(await screen.findByText("Elige la cancha a la que pasa la reserva.")).toBeInTheDocument();
    expect(screen.getByText("Escribe un motivo de 10 a 300 caracteres.")).toBeInTheDocument();
    expect(reubicarReserva).not.toHaveBeenCalled();
  });

  it("reubica a la cancha elegida con el motivo sin espacios de más y dice a dónde pasó", async () => {
    mostrar(CON_CANCHAS);
    vi.mocked(reubicarReserva).mockResolvedValue({ tipo: "aceptado", cuerpo: { tipo: "reubicada", codigo: "7K3Q9X", canchaAnterior: "Cancha 1", canchaNueva: "Cancha 2", reubicadaEn: "2026-11-29T00:30:00.000Z" } });

    await userEvent.click(await screen.findByRole("radio", { name: /Cancha 2/ }));
    await userEvent.type(screen.getByRole("textbox", { name: /motivo/i }), `  ${MOTIVO}  `);
    await userEvent.click(screen.getByRole("button", { name: "Reubicar reserva" }));

    expect(reubicarReserva).toHaveBeenCalledWith("7K3Q9X", 2, MOTIVO);
    expect(await screen.findByRole("heading", { name: "Reserva reubicada" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Pasó de Cancha 1 a Cancha 2. Le avisamos al cliente.");
    expect(screen.getByRole("link", { name: "Volver" })).toHaveAttribute("href", "/recepcion");
  });

  it("si la cancha se ocupó antes de confirmar, dice por qué y vuelve a pedir las que quedan", async () => {
    mostrar(CON_CANCHAS);
    vi.mocked(reubicarReserva).mockResolvedValue({ tipo: "rechazado", estado: 409, mensaje: "La Cancha 2 ya se ocupó en ese horario. Elige otra cancha.", errores: {} });

    await userEvent.click(await screen.findByRole("radio", { name: /Cancha 2/ }));
    await userEvent.type(screen.getByRole("textbox", { name: /motivo/i }), MOTIVO);
    await userEvent.click(screen.getByRole("button", { name: "Reubicar reserva" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("La Cancha 2 ya se ocupó en ese horario.");
    expect(consultarReubicacion).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("heading", { name: "Reserva reubicada" })).not.toBeInTheDocument();
  });

  it("muestra los errores de campo que manda el server", async () => {
    mostrar(CON_CANCHAS);
    vi.mocked(reubicarReserva).mockResolvedValue({ tipo: "rechazado", estado: 400, mensaje: "Revisa los datos marcados.", errores: { motivo: "Escribe un motivo de 10 a 300 caracteres." } });

    await userEvent.click(await screen.findByRole("radio", { name: /Cancha 3/ }));
    await userEvent.type(screen.getByRole("textbox", { name: /motivo/i }), MOTIVO);
    await userEvent.click(screen.getByRole("button", { name: "Reubicar reserva" }));

    expect(await screen.findByText("Escribe un motivo de 10 a 300 caracteres.")).toBeInTheDocument();
  });

  it("sin cancha libre lo dice y ofrece cancelar por la falla del local", async () => {
    mostrar({ reserva: RESERVA, canchas: [] });

    expect(await screen.findByText("No hay una cancha del mismo tipo libre durante todo ese turno.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cancelar por falla del local" })).toHaveAttribute("href", "/recepcion/reservas/7K3Q9X/cancelacion?motivo=FALLA_DEL_LOCAL");
    expect(screen.queryByRole("button", { name: "Reubicar reserva" })).not.toBeInTheDocument();
  });

  it("si la reserva ya no se puede reubicar, muestra el motivo", async () => {
    vi.mocked(consultarReubicacion).mockResolvedValue({ tipo: "rechazado", estado: 409, mensaje: "El turno ya terminó: ya no se puede reubicar la reserva.", errores: {} });
    render(<ReubicarReserva codigo="7K3Q9X" volverA="/recepcion" cancelarPorFalla="/recepcion" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("El turno ya terminó");
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });
});
