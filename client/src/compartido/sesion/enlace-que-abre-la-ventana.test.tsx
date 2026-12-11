import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EnlaceQueAbreLaVentana } from "./enlace-que-abre-la-ventana";

describe("EnlaceQueAbreLaVentana", () => {
  it("lleva a la ventana con el turno de la dirección", () => {
    render(<EnlaceQueAbreLaVentana href="/iniciar-sesion?cancha=1&fecha=2026-12-11&desde=06%3A30">Ingresar para reservar</EnlaceQueAbreLaVentana>);

    expect(screen.getByRole("link", { name: "Ingresar para reservar" })).toHaveAttribute("href", "/iniciar-sesion?cancha=1&fecha=2026-12-11&desde=06%3A30");
  });
});
