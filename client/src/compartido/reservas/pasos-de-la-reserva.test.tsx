import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PasosDeLaReserva } from "./pasos-de-la-reserva";

describe("PasosDeLaReserva", () => {
  it("dice en qué paso se está de los tres y cuál es", () => {
    render(<PasosDeLaReserva paso={2} />);

    expect(screen.getByText("Paso 2 de 3 · Confirmar")).toBeInTheDocument();
  });

  it("marca como hechos los pasos anteriores y como actual el de ahora", () => {
    render(<PasosDeLaReserva paso={2} />);

    const pasos = screen.getAllByRole("listitem");
    expect(pasos.map((paso) => paso.getAttribute("aria-current"))).toEqual([null, "step", null]);
    expect(pasos[0]).toHaveAccessibleName("Tu turno, hecho");
  });
});
