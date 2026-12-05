import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { clubDePrueba } from "../../../../test/compartido/club/club-de-prueba";
import { CalculadoraDelTurno } from "./calculadora-del-turno";

const { tarifas } = clubDePrueba();
const resultado = () => screen.getByRole("status", { name: "Lo que pone cada uno" });

describe("CalculadoraDelTurno", () => {
  afterEach(cleanup);

  it("empieza con el primer tipo, de noche y entre los que entran en la cancha", () => {
    render(<CalculadoraDelTurno tarifas={tarifas} />);

    expect(screen.getByRole("button", { name: "Fútbol 5" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "De noche" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("10", { selector: "output" })).toBeInTheDocument();
    expect(within(resultado()).getByText("S/ 8.00")).toBeInTheDocument();
    expect(resultado()).toHaveTextContent("Turno completoS/ 80.00");
    expect(resultado()).toHaveTextContent("Para separarS/ 40.00 · S/ 4.00 cada uno");
  });

  it("al cambiar de tipo y de franja usa su precio y vuelve a los jugadores de esa cancha", async () => {
    const usuario = userEvent.setup();
    render(<CalculadoraDelTurno tarifas={tarifas} />);

    await usuario.click(screen.getByRole("button", { name: "Fútbol 7" }));
    await usuario.click(screen.getByRole("button", { name: "De día" }));

    expect(screen.getByText("14", { selector: "output" })).toBeInTheDocument();
    expect(resultado()).toHaveTextContent("Turno completoS/ 120.00");
    expect(within(resultado()).getByText("S/ 8.58")).toBeInTheDocument();
  });

  it("suma y resta jugadores sin bajar de 2 ni pasar de 30", async () => {
    const usuario = userEvent.setup();
    render(<CalculadoraDelTurno tarifas={tarifas} />);
    const menos = screen.getByRole("button", { name: "Un jugador menos" });

    for (let i = 0; i < 9; i++) await usuario.click(menos);

    expect(screen.getByText("2", { selector: "output" })).toBeInTheDocument();
    expect(menos).toBeDisabled();
    expect(within(resultado()).getByText("S/ 40.00")).toBeInTheDocument();
  });

  it("sin adelanto guardado dice que está por definir", () => {
    render(<CalculadoraDelTurno tarifas={tarifas.map((t) => ({ ...t, adelantoDia: null, adelantoNoche: null }))} />);

    expect(resultado()).toHaveTextContent("Para separarAdelanto por definir");
  });

  it("con un solo tipo no ofrece elegir la cancha", () => {
    render(<CalculadoraDelTurno tarifas={[tarifas[0]]} />);

    expect(screen.queryByRole("group", { name: "Cancha" })).not.toBeInTheDocument();
  });
});
