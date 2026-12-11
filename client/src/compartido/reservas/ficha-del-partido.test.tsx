import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FichaDelPartido } from "./ficha-del-partido";

const turno = { tipo: "FUTBOL_5" as const, fecha: "2026-12-07", desde: "19:00", hasta: "20:00", cancha: { nombre: "Cancha 3", tieneIluminacion: true } };

describe("FichaDelPartido", () => {
  it("dice el turno: el tamaño, el día, la hora y la cancha", () => {
    render(<FichaDelPartido {...turno} />);

    expect(screen.getByText("Fútbol 5 · lunes, 7 de diciembre")).toBeInTheDocument();
    expect(screen.getByText("19:00–20:00")).toBeInTheDocument();
    expect(screen.getByText("Cancha 3")).toBeInTheDocument();
  });

  it("dice cómo es la cancha: su luz y sus detalles", () => {
    render(<FichaDelPartido {...turno} detalles={["Techada", "Bancas"]} />);

    expect(screen.getByRole("list", { name: "Cómo es la cancha" })).toHaveTextContent("Con luzTechadaBancas");
  });

  it("una cancha sin luz lo dice", () => {
    render(<FichaDelPartido {...turno} cancha={{ nombre: "Cancha 23", tieneIluminacion: false }} />);

    expect(screen.getByText("Solo luz natural")).toBeInTheDocument();
  });

  it("indica cuántos turnos seguidos son solo cuando hay más de uno", () => {
    const { rerender } = render(<FichaDelPartido {...turno} turnos={1} />);
    expect(screen.queryByText(/turnos seguidos/)).not.toBeInTheDocument();

    rerender(<FichaDelPartido {...turno} hasta="21:00" turnos={2} />);
    expect(screen.getByText("2 turnos seguidos")).toBeInTheDocument();
  });
});
