import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { miReservaDePrueba } from "../../../../test/features/reservas/mi-reserva-de-prueba";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import { ReservaSeparada } from "./reserva-separada";

const REUBICACION = { canchaAnterior: "Cancha 2", reubicadaEn: "2026-11-29T00:30:00.000Z", motivo: "Se rompió el arco de la Cancha 2." };

describe("Cambio de cancha en mi reserva", () => {
  it("dice la cancha nueva, la anterior, cuándo y el motivo, y que lo demás sigue igual", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "CONFIRMADA", acciones: [], reubicacion: REUBICACION })} />, { wrapper: ProveedorDeAvisos });

    const cambio = screen.getByRole("region", { name: "Cambiamos tu cancha" });
    expect(cambio).toHaveTextContent("pasó de Cancha 2 a Cancha 1");
    expect(cambio).toHaveTextContent("Motivo: Se rompió el arco de la Cancha 2.");
    expect(cambio).toHaveTextContent("Tu horario, tu precio y lo que pagaste siguen igual.");
  });

  it("una reserva que nunca cambió de cancha no lo muestra", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "CONFIRMADA", acciones: [] })} />, { wrapper: ProveedorDeAvisos });

    expect(screen.queryByRole("region", { name: "Cambiamos tu cancha" })).not.toBeInTheDocument();
  });
});
