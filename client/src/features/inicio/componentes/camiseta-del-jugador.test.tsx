import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CamisetaDelJugador } from "./camiseta-del-jugador";

describe("CamisetaDelJugador", () => {
  it("lleva el dorsal elegido en la espalda", () => {
    render(<CamisetaDelJugador nombres="Lucía" apellidos="Ramos Díaz" dorsal={10} />);

    expect(screen.getByRole("img", { name: "Camiseta de Lucía Ramos Díaz con el dorsal 10" })).toHaveTextContent("10");
    expect(screen.getByRole("link", { name: "Cambiar mi dorsal" })).toHaveAttribute("href", "/inicio/cuenta");
  });

  it("sin dorsal lleva las iniciales e invita a elegir uno", () => {
    render(<CamisetaDelJugador nombres="Lucía" apellidos="Ramos Díaz" />);

    expect(screen.getByRole("img", { name: "Camiseta de Lucía Ramos Díaz" })).toHaveTextContent("LR");
    expect(screen.getByRole("link", { name: "Elegir mi dorsal" })).toHaveAttribute("href", "/inicio/cuenta");
  });
});
