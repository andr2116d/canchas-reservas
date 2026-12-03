import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LoQueFaltaParaReservar } from "./lo-que-falta-para-reservar";

describe("LoQueFaltaParaReservar", () => {
  it("lista lo que falta con un enlace a dónde se define", () => {
    render(<LoQueFaltaParaReservar faltantes={[{ texto: "Falta la regla de cancelación.", donde: "Reglas de reserva › Cancelación", ruta: "/administracion/reglas-de-reserva" }]} />);

    const tarjeta = screen.getByRole("region", { name: "Para que se pueda reservar" });
    expect(within(tarjeta).getByText("Falta la regla de cancelación.")).toBeInTheDocument();
    expect(within(tarjeta).getByRole("link", { name: "Reglas de reserva › Cancelación" })).toHaveAttribute("href", "/administracion/reglas-de-reserva");
  });

  it("si no falta nada, confirma que ya se puede reservar", () => {
    render(<LoQueFaltaParaReservar faltantes={[]} />);

    expect(screen.queryByRole("region", { name: "Para que se pueda reservar" })).not.toBeInTheDocument();
    expect(screen.getByText("El local está listo: ya se puede reservar.")).toBeInTheDocument();
  });
});
