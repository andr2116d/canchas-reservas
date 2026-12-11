import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DevolucionDeMaterial } from "./devolucion-de-material";

vi.mock("../servicios/material-de-reserva.api", () => ({ registrarDevolucion: vi.fn() }));

describe("DevolucionDeMaterial", () => {
  it("estima el cargo como el server: cada línea a 10 céntimos hacia abajo", async () => {
    const usuario = userEvent.setup();
    render(
      <DevolucionDeMaterial
        codigo="LP-ABC123"
        ejecutar={vi.fn()}
        entregas={[
          { adicionalId: 1, nombre: "Chalecos", precioUnitario: "12.55", cantidadEntregada: 2 },
          { adicionalId: 2, nombre: "Balón", precioUnitario: "5.15", cantidadEntregada: 1 },
        ]}
      />,
    );

    await usuario.clear(screen.getByLabelText("Devueltas en buen estado de Chalecos"));
    await usuario.type(screen.getByLabelText("Devueltas en buen estado de Chalecos"), "0");
    await usuario.clear(screen.getByLabelText("Devueltas en buen estado de Balón"));
    await usuario.type(screen.getByLabelText("Devueltas en buen estado de Balón"), "0");

    expect(screen.getByText("Perdidas o rotas: 2 · S/ 25.10")).toBeInTheDocument();
    expect(screen.getByText("Perdidas o rotas: 1 · S/ 5.10")).toBeInTheDocument();
    expect(screen.getByText("Total estimado del cargo", { exact: false })).toHaveTextContent("S/ 30.20");
  });
});
