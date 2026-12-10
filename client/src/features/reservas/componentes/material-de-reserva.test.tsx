import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cobrarMaterial, consultarMaterial } from "../servicios/material-de-reserva.api";
import { MaterialDeReserva } from "./material-de-reserva";

vi.mock("../servicios/material-de-reserva.api", () => ({
  consultarMaterial: vi.fn(),
  cobrarMaterial: vi.fn(),
  registrarEntrega: vi.fn(),
  quitarEntrega: vi.fn(),
  registrarDevolucion: vi.fn(),
}));

describe("MaterialDeReserva", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(consultarMaterial).mockResolvedValue({
      tipo: "aceptado",
      cuerpo: {
        codigo: "LP-ABC123",
        puedeEditar: false,
        cargo: { total: "25.15", estadoDelCargo: "PENDIENTE", decisionDelCargo: "ACEPTADO" },
        pedidos: [],
        entregas: [],
        catalogoActivo: [],
      },
    } as Awaited<ReturnType<typeof consultarMaterial>>);
    vi.mocked(cobrarMaterial).mockResolvedValue({ tipo: "aceptado", cuerpo: { total: "25.15", estadoDelCargo: "COBRADO", decisionDelCargo: "ACEPTADO" } } as Awaited<ReturnType<typeof cobrarMaterial>>);
  });

  it("en efectivo cobra un cargo con céntimos sueltos a 10 céntimos hacia abajo y lo avisa", async () => {
    const usuario = userEvent.setup();
    render(<MaterialDeReserva codigo="LP-ABC123" />);

    await usuario.selectOptions(await screen.findByLabelText("Método de pago"), "EFECTIVO");
    expect(screen.getByRole("status")).toHaveTextContent("En efectivo se cobran S/ 25.10: los S/ 0.05 se redondean a favor del cliente.");
    await usuario.click(screen.getByRole("button", { name: "Registrar cobro" }));

    expect(cobrarMaterial).toHaveBeenCalledWith("LP-ABC123", "25.10", "EFECTIVO", undefined);
  });

  it("con Yape cobra el cargo exacto", async () => {
    const usuario = userEvent.setup();
    render(<MaterialDeReserva codigo="LP-ABC123" />);

    await usuario.selectOptions(await screen.findByLabelText("Método de pago"), "YAPE");
    await usuario.type(screen.getByLabelText("Número de operación"), "op7");
    await usuario.click(screen.getByRole("button", { name: "Registrar cobro" }));

    expect(cobrarMaterial).toHaveBeenCalledWith("LP-ABC123", "25.15", "YAPE", "op7");
  });
});
