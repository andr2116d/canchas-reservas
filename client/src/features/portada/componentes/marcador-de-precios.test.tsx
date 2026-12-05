import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { clubDePrueba } from "../../../../test/compartido/club/club-de-prueba";
import { inicioDeLaNoche, MarcadorDePrecios } from "./marcador-de-precios";

const { tarifas, horario } = clubDePrueba();
const resultado = () => screen.getByRole("status", { name: "Lo que pone cada uno" });
const jugadores = () => screen.getByRole("group", { name: "¿Cuántos juegan?" });

describe("MarcadorDePrecios", () => {
  afterEach(cleanup);

  it("empieza con el primer tipo de noche, repartido entre los que entran en la cancha", () => {
    render(<MarcadorDePrecios tarifas={tarifas} horario={horario} />);

    expect(screen.getByRole("button", { name: "Fútbol 5 de noche: S/ 80.00" })).toHaveAttribute("aria-pressed", "true");
    expect(jugadores()).toHaveTextContent("10");
    expect(within(resultado()).getByText("S/ 8.00")).toBeInTheDocument();
    expect(resultado()).toHaveTextContent("Turno completoS/ 80.00");
    expect(resultado()).toHaveTextContent("Para separarS/ 40.00 · S/ 4.00 cada uno");
  });

  it("al tocar otro precio lo reparte y, si es otra cancha, vuelve a los que entran en ella", async () => {
    render(<MarcadorDePrecios tarifas={tarifas} horario={horario} />);

    await userEvent.setup().click(screen.getByRole("button", { name: "Fútbol 7 de día: S/ 120.00" }));

    expect(screen.getByText("Fútbol 7 de día")).toBeInTheDocument();
    expect(jugadores()).toHaveTextContent("14");
    expect(resultado()).toHaveTextContent("Turno completoS/ 120.00");
    expect(within(resultado()).getByText("S/ 8.58")).toBeInTheDocument();
  });

  it("suma y resta jugadores sin bajar de 2 ni pasar de 30", async () => {
    const usuario = userEvent.setup();
    render(<MarcadorDePrecios tarifas={tarifas} horario={horario} />);
    const menos = screen.getByRole("button", { name: "Un jugador menos" });

    for (let i = 0; i < 9; i++) await usuario.click(menos);

    expect(jugadores()).toHaveTextContent("2");
    expect(menos).toBeDisabled();
    expect(within(resultado()).getByText("S/ 40.00")).toBeInTheDocument();
  });

  it("sin adelanto guardado dice que está por definir", () => {
    render(<MarcadorDePrecios tarifas={tarifas.map((t) => ({ ...t, adelantoDia: null, adelantoNoche: null }))} horario={horario} />);

    expect(resultado()).toHaveTextContent("Para separarAdelanto por definir");
  });

  it("si todos los turnos duran lo mismo lo dice una vez, al pie", () => {
    render(<MarcadorDePrecios tarifas={tarifas.map((t) => ({ ...t, duracionDelTurnoHoras: 1 }))} horario={horario} />);

    expect(screen.getByText("Turno completo de 1 hora, con IGV.")).toBeInTheDocument();
    expect(within(screen.getByRole("row", { name: /Fútbol 7/ })).getByRole("rowheader")).toHaveTextContent(/^Fútbol 7$/);
  });
});

describe("inicioDeLaNoche", () => {
  it("con la misma hora todos los días la dice una vez; si cambia, las dice todas", () => {
    expect(inicioDeLaNoche(horario)).toBe("desde las 18:00");
    expect(inicioDeLaNoche({ dias: [...(horario?.dias ?? []), { dia: "SABADO", abre: "08:00", cierra: "23:00", inicioDeLaNoche: "17:30" }] })).toBe("desde las 17:30 o 18:00, según el día");
  });
});
