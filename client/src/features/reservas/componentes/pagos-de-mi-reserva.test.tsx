import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { miReservaDePrueba } from "../../../../test/features/reservas/mi-reserva-de-prueba";
import { PagosDeMiReserva } from "./pagos-de-mi-reserva";

describe("PagosDeMiReserva", () => {
  it("dice cuánto se entregó en efectivo y el redondeo a favor del jugador", () => {
    const reserva = miReservaDePrueba({
      pagos: [{ concepto: "SALDO", monto: "29.75", redondeo: "0.05", metodo: "EFECTIVO", fecha: "2026-11-27T00:00:00.000Z" }],
    });

    render(<PagosDeMiReserva reserva={reserva} />);

    expect(screen.getByText("Entregaste S/ 29.70 en efectivo: los S/ 0.05 se redondearon a tu favor.")).toBeInTheDocument();
  });

  it("sin redondeo no agrega nada", () => {
    const reserva = miReservaDePrueba({
      pagos: [{ concepto: "SALDO", monto: "29.70", metodo: "EFECTIVO", fecha: "2026-11-27T00:00:00.000Z" }],
    });

    render(<PagosDeMiReserva reserva={reserva} />);

    expect(screen.queryByText(/se redondearon a tu favor/)).not.toBeInTheDocument();
  });
});
