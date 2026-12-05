import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mapaDePrueba, mapaDeTurnosLargos } from "../../../../../test/features/disponibilidad/mapa-de-prueba";
import { horasPorJugar } from "../../utilidades/turnos-por-hora";
import { ListaDeHoras } from "./lista-de-horas";

function mostrar(mapa = mapaDeTurnosLargos(), elegida?: string) {
  render(<ListaDeHoras horas={horasPorJugar(mapa.tipos[0], mapa.ahora)} elegida={elegida} inicioDeLaNoche="18:00" alElegir={vi.fn()} />);
}

describe("ListaDeHoras", () => {
  afterEach(cleanup);

  it("con turnos de más de una hora, cada hora dice hasta cuándo va", () => {
    mostrar();

    expect(screen.getByRole("button", { name: /^15:00 a 17:00/ })).toHaveTextContent("15:00a 17:00");
    expect(screen.getByText("Empieza de día y termina de noche")).toBeInTheDocument();
  });

  it("el turno corto del final lo dice con su hora de fin", async () => {
    mostrar(mapaDeTurnosLargos(), "21:00");

    expect(screen.getByRole("button", { name: /^21:00 a 22:00/ })).toHaveTextContent(/^21:00a 22:00.*Turno corto/);
    await userEvent.setup().click(screen.getByRole("button", { name: "De noche · desde S/ 80.00" }));
  });

  it("con turnos de una hora no repite hasta cuándo va", () => {
    mostrar(mapaDePrueba(), "17:00");

    expect(screen.queryByText(/^a \d/)).not.toBeInTheDocument();
  });
});
