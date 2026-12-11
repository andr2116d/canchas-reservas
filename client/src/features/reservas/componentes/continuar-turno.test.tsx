import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { ContinuarTurno } from "./continuar-turno";
import { confirmarContinuacion, consultarContinuacion } from "../servicios/continuacion.api";

vi.mock("../servicios/continuacion.api");
vi.mock("./comprobantes-en-recepcion", () => ({
  ComprobantesEnRecepcion: () => <h2>Comprobantes</h2>,
}));

const turno = {
  cancha: "Cancha 3", canchaId: 3, inicio: "2026-12-10T13:00:00.000Z", fin: "2026-12-10T14:00:00.000Z",
  desde: "08:00", hasta: "09:00", precio: "80.00", titularTieneDocumento: true,
};

it("cobra el turno completo de 08:00 a 09:00 y muestra los comprobantes de la misma reserva", async () => {
  vi.mocked(consultarContinuacion).mockResolvedValue({ tipo: "aceptado", cuerpo: turno });
  vi.mocked(confirmarContinuacion).mockResolvedValue({ tipo: "aceptado", cuerpo: turno });
  const usuario = userEvent.setup();
  render(<ContinuarTurno codigo="LXDCPP" />);

  expect(await screen.findByText("08:00 a 09:00")).toBeInTheDocument();
  await usuario.selectOptions(screen.getByLabelText(/^Método de pago/), "EFECTIVO");
  await usuario.click(screen.getByRole("button", { name: "Registrar pago y continuar" }));

  expect(confirmarContinuacion).toHaveBeenCalledWith("LXDCPP", expect.objectContaining({
    inicio: turno.inicio, fin: turno.fin, precio: "80.00",
    cobro: expect.objectContaining({ monto: "80.00", metodo: "EFECTIVO" }),
  }));
  expect(await screen.findByText("Reserva LXDCPP ampliada hasta las 09:00.")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Comprobantes" })).toBeInTheDocument();
});

it("si el siguiente turno está ocupado, avisa y no muestra el formulario de cobro", async () => {
  vi.mocked(consultarContinuacion).mockResolvedValue({
    tipo: "rechazado", estado: 409, mensaje: "El siguiente turno no está disponible en esta cancha.", errores: {},
  });
  render(<ContinuarTurno codigo="LXDCPP" />);

  expect(await screen.findByRole("status")).toHaveTextContent("El siguiente turno no está disponible en esta cancha.");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Registrar pago y continuar" })).not.toBeInTheDocument();
});
