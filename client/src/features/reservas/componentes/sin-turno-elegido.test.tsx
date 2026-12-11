import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SinTurnoElegido } from "./sin-turno-elegido";

describe("SinTurnoElegido", () => {
  it("pide elegir primero un turno y lleva a elegirlo, sin mostrarlo como error", () => {
    render(<SinTurnoElegido explicacion="Elige el día, la hora y la cancha." enlace={{ destino: "/reservar", texto: "Elegir turno" }} />);

    expect(screen.getByRole("heading", { name: "Primero elige un turno" })).toBeInTheDocument();
    expect(screen.getByText("Elige el día, la hora y la cancha.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Elegir turno" })).toHaveAttribute("href", "/reservar");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("sin enlace no repite el que ya ofrece la página", () => {
    render(<SinTurnoElegido explicacion="Elige la cancha y la hora en el mapa de disponibilidad." />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
