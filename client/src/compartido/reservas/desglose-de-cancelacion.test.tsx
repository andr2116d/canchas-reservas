import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { PrevisionDeCancelacion } from "./cancelacion";
import { DesgloseDeCancelacion } from "./desglose-de-cancelacion";

const PREVISION: PrevisionDeCancelacion = {
  pagado: "40.00",
  desdeHoras: 24,
  porcentaje: 100,
  formas: ["DINERO", "CREDITO"],
  devolucionDelAnticipo: "40.00",
  excedente: "0.00",
  retenido: "0.00",
  totalADevolver: "40.00",
};

describe("DesgloseDeCancelacion", () => {
  it("al jugador le habla de tú", () => {
    render(<DesgloseDeCancelacion prevision={PREVISION} alElegir={() => undefined} />);

    expect(screen.getByText(/^Pagaste S\/ 40.00\. Cancelas con 24 h/)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "¿Cómo quieres recibirlo?" })).toBeInTheDocument();
  });

  it("al personal le habla del cliente", () => {
    render(<DesgloseDeCancelacion prevision={PREVISION} alElegir={() => undefined} voz="personal" />);

    expect(screen.getByText(/^El cliente pagó S\/ 40.00\. Con 24 h o más de anticipación/)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "¿Cómo lo recibe el cliente?" })).toBeInTheDocument();
    expect(screen.getByText("Por el mismo medio con que pagó, cuando es posible.")).toBeInTheDocument();
    expect(screen.getByText(/en verse en su cuenta depende de su banco/)).toBeInTheDocument();
  });

  it("por una falla del local explica que se devuelve todo lo pagado", () => {
    render(<DesgloseDeCancelacion prevision={PREVISION} alElegir={() => undefined} voz="personal" porFalla />);

    expect(screen.getByText("El cliente pagó S/ 40.00. Por una falla del local se devuelve el 100 % de lo pagado.")).toBeInTheDocument();
  });
});
