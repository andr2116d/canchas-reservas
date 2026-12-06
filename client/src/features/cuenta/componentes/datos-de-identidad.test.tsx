import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DatosDeIdentidad } from "./datos-de-identidad";
import { unaCuenta } from "../../../../test/compartido/cuenta/una-cuenta";

describe("DatosDeIdentidad", () => {
  afterEach(cleanup);

  it("muestra los datos que identifican a la persona, sin dejarlos editar", () => {
    render(<DatosDeIdentidad cuenta={unaCuenta()} />);

    expect(screen.getByText("Valeria León Paredes")).toBeInTheDocument();
    expect(screen.getByText("DNI 45678912")).toBeInTheDocument();
    expect(screen.getByText("14/05/1998")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it.each([
    ["JUGADOR", "pide a recepción que los corrija"],
    ["RECEPCIONISTA", "pide a administración que los corrija"],
  ] as const)("explica a %s a quién pedir una corrección", (rol, texto) => {
    render(<DatosDeIdentidad cuenta={unaCuenta({ rol })} />);

    expect(screen.getByText(new RegExp(texto))).toBeInTheDocument();
  });

  it("dice al jugador que recepción valida su cuenta con el documento en su primer check-in", () => {
    render(<DatosDeIdentidad cuenta={unaCuenta({ identidadValidadaEn: null })} />);

    expect(screen.getByText("Por validar")).toBeInTheDocument();
    expect(screen.getByText(/en tu primer check-in, recepción verá tu documento/i)).toBeInTheDocument();
  });

  it("dice desde qué día está validada la cuenta del jugador", () => {
    render(<DatosDeIdentidad cuenta={unaCuenta({ identidadValidadaEn: "2026-12-07T02:00:00.000Z" })} />);

    expect(screen.getByText("Validada en recepción el 06/12/2026")).toBeInTheDocument();
    expect(screen.queryByText(/primer check-in/i)).not.toBeInTheDocument();
  });

  it("al personal no le muestra la validación de jugadores", () => {
    render(<DatosDeIdentidad cuenta={unaCuenta({ rol: "RECEPCIONISTA", identidadValidadaEn: null })} />);

    expect(screen.queryByText("Por validar")).not.toBeInTheDocument();
  });
});
