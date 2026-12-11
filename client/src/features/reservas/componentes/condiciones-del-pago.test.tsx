import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CondicionesDelPago } from "./condiciones-del-pago";

const PLAZOS = [
  { hasta: "2026-12-12T23:00:00.000Z", porcentaje: 100, ofreceCredito: true },
  { hasta: "2026-12-13T23:00:00.000Z", porcentaje: 0, ofreceCredito: false },
];

describe("CondicionesDelPago", () => {
  it("muestra la regla de cancelación, los enlaces legales y la regla hora por hora con varios turnos", () => {
    render(
      <CondicionesDelPago
        adelanto="80.00"
        plazos={PLAZOS}
        turnos={[
          { desde: "18:00", hasta: "19:00", precio: "80.00", adelanto: "40.00" },
          { desde: "19:00", hasta: "20:00", precio: "80.00", adelanto: "40.00" },
        ]}
        aceptarTerminos
        acepta={false}
        alCambiar={vi.fn()}
      />,
    );

    expect(screen.getByText(/se devuelven S\/ 80\.00 del adelanto/)).toBeInTheDocument();
    expect(screen.getByText(/Con varios turnos, cada hora sigue la regla según su propia hora de inicio/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Términos y condiciones" })).toHaveAttribute("href", "/legal/terminos");
    expect(screen.getByRole("link", { name: "Cancelaciones y devoluciones" })).toHaveAttribute("href", "/legal/cancelaciones");
    expect(screen.getByRole("checkbox", { name: /Acepto la regla de cancelación de esta reserva y los términos actualizados/ })).not.toBeChecked();
  });
});
