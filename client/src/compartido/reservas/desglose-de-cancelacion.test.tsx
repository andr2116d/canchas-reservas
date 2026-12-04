import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { PrevisionDeCancelacion } from "./cancelacion";
import { DesgloseDeCancelacion } from "./desglose-de-cancelacion";

const PREVISION: PrevisionDeCancelacion = {
  pagado: "40.00",
  desdeHoras: 24,
  porcentaje: 100,
  formas: ["DINERO", "CREDITO"],
  aSusMedios: null,
  devolucionDelAnticipo: "40.00",
  excedente: "0.00",
  retenido: "0.00",
  totalADevolver: "40.00",
};

describe("DesgloseDeCancelacion", () => {
  it("al jugador le habla de tú", () => {
    render(<DesgloseDeCancelacion prevision={PREVISION} eleccion={{}} alElegir={() => undefined} />);

    expect(screen.getByText(/^Pagaste S\/ 40.00\. Cancelas con 24 h/)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "¿Cómo quieres recibirlo?" })).toBeInTheDocument();
  });

  it("al personal le habla del cliente", () => {
    render(<DesgloseDeCancelacion prevision={PREVISION} eleccion={{}} alElegir={() => undefined} voz="personal" />);

    expect(screen.getByText(/^El cliente pagó S\/ 40.00\. Con 24 h o más de anticipación/)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "¿Cómo lo recibe el cliente?" })).toBeInTheDocument();
    expect(screen.getByText("En efectivo, Yape o Plin. Pide su documento de identidad.")).toBeInTheDocument();
    expect(screen.getByText(/en verse en su cuenta depende de su banco/)).toBeInTheDocument();
  });

  it("por una falla del local explica que se devuelve todo lo pagado", () => {
    render(<DesgloseDeCancelacion prevision={PREVISION} eleccion={{}} alElegir={() => undefined} voz="personal" porFalla />);

    expect(screen.getByText("El cliente pagó S/ 40.00. Por una falla del local se devuelve el 100 % de lo pagado.")).toBeInTheDocument();
  });

  describe("a los medios con que se pagó", () => {
    const CON_QR: PrevisionDeCancelacion = {
      ...PREVISION,
      formas: ["A_SUS_MEDIOS", "DINERO", "CREDITO"],
      aSusMedios: [
        { medio: "TARJETA", monto: "30.00", vuelveSolo: true },
        { medio: "BILLETERA", monto: "10.00", vuelveSolo: false },
      ],
    };

    it("ofrece las tres formas y dice cuánto vuelve a cada medio, marcando lo pagado con QR", () => {
      render(<DesgloseDeCancelacion prevision={CON_QR} eleccion={{ forma: "A_SUS_MEDIOS" }} alElegir={() => undefined} />);

      expect(screen.getByRole("radio", { name: /^A los medios con que pagaste/ })).toBeChecked();
      expect(screen.getByRole("radio", { name: /^Todo en recepción/ })).toBeInTheDocument();
      expect(screen.getByRole("radio", { name: /^Todo como crédito/ })).toBeInTheDocument();
      expect(screen.getByText("Tarjeta: S/ 30.00, vuelve sola")).toBeInTheDocument();
      expect(screen.getByText("Pagado con QR: S/ 10.00, no se devuelve al QR")).toBeInTheDocument();
    });

    it("pide elegir si lo pagado con QR va como crédito o en recepción", async () => {
      const alElegir = vi.fn();
      render(<DesgloseDeCancelacion prevision={CON_QR} eleccion={{ forma: "A_SUS_MEDIOS" }} alElegir={alElegir} />);

      await userEvent.click(screen.getByRole("radio", { name: /^Como crédito/ }));

      expect(screen.getByRole("group", { name: "¿Cómo recibes lo pagado con QR?" })).toBeInTheDocument();
      expect(alElegir).toHaveBeenCalledWith({ forma: "A_SUS_MEDIOS", restoEn: "CREDITO" });
    });

    it("con todo en recepción no pregunta por el QR", () => {
      render(<DesgloseDeCancelacion prevision={CON_QR} eleccion={{ forma: "DINERO" }} alElegir={() => undefined} />);

      expect(screen.queryByRole("group", { name: "¿Cómo recibes lo pagado con QR?" })).not.toBeInTheDocument();
    });
  });
});
