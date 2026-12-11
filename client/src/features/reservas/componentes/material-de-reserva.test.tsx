import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cobrarMaterial, consultarMaterial } from "../servicios/material-de-reserva.api";
import { subirEvidenciaDePago } from "../servicios/evidencias.api";
import { MaterialDeReserva } from "./material-de-reserva";

vi.mock("../servicios/material-de-reserva.api", () => ({
  consultarMaterial: vi.fn(),
  cobrarMaterial: vi.fn(),
  registrarEntrega: vi.fn(),
  quitarEntrega: vi.fn(),
  registrarDevolucion: vi.fn(),
}));

vi.mock("../servicios/evidencias.api", () => ({ subirEvidenciaDePago: vi.fn() }));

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

    expect(cobrarMaterial).toHaveBeenCalledWith("LP-ABC123", { monto: "25.10", metodo: "EFECTIVO" });
  });

  it("con Yape exige la foto y registra el cargo exacto al adjuntarla", async () => {
    const usuario = userEvent.setup();
    render(<MaterialDeReserva codigo="LP-ABC123" />);

    await usuario.selectOptions(await screen.findByLabelText("Método de pago"), "YAPE");
    await usuario.type(screen.getByLabelText(/^Número de operación/), "01234567");
    await usuario.click(screen.getByRole("button", { name: "Registrar cobro" }));
    expect(cobrarMaterial).not.toHaveBeenCalled();
    vi.mocked(subirEvidenciaDePago).mockResolvedValue({ tipo: "aceptado", cuerpo: { id: 45, sha256: "", mime: "image/png", tamanoBytes: 1 } });
    await usuario.upload(screen.getByLabelText("Foto del comprobante de pago"), new File(["foto"], "pago.png", { type: "image/png" }));
    await screen.findByText("Foto adjunta");
    await usuario.click(screen.getByRole("button", { name: "Registrar cobro" }));

    expect(cobrarMaterial).toHaveBeenCalledWith("LP-ABC123", { monto: "25.15", metodo: "YAPE", numeroOperacion: "01234567", evidenciaId: 45 });
  });
});
