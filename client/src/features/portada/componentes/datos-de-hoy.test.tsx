import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { clubDePrueba } from "../../../../test/compartido/club/club-de-prueba";
import { DatosDeHoy } from "./datos-de-hoy";

const { local, horario } = clubDePrueba();

describe("DatosDeHoy", () => {
  afterEach(cleanup);

  it("da la dirección, que lleva al contacto, y el horario del día", () => {
    render(<DatosDeHoy local={local} horario={horario} hoy="2026-11-23" />);

    expect(screen.getByRole("link", { name: "Av. América Sur 1234, Víctor Larco Herrera, Trujillo, La Libertad" })).toHaveAttribute("href", "/contacto");
    expect(screen.getByText("Hoy de 08:00 a 23:00")).toBeInTheDocument();
  });

  it("un día que no abre lo dice", () => {
    render(<DatosDeHoy local={local} horario={horario} hoy="2026-11-24" />);

    expect(screen.getByText("Hoy no abrimos")).toBeInTheDocument();
  });

  it("sin datos del local ni horario no muestra nada", () => {
    const { container } = render(<DatosDeHoy local={null} horario={null} hoy="2026-11-23" />);

    expect(container).toBeEmptyDOMElement();
  });
});
