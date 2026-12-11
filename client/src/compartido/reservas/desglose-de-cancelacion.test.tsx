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
  turnos: [
    { inicio: "2026-12-05T00:00:00.000Z", minutosDeAnticipacion: 1800, desdeHoras: 24, porcentaje: 100, anticipo: "40.00", devolucion: "40.00", retenido: "0.00" },
  ],
};

/** Un turno de la previsión: a las 18:00, 19:00 o 20:00 de Lima, con S/ 30 de adelanto pagado. */
const hora = (inicio: string, [minutosDeAnticipacion, desdeHoras, porcentaje]: [number, number, number], devolucion: string) => ({
  inicio,
  minutosDeAnticipacion,
  desdeHoras,
  porcentaje,
  anticipo: "30.00",
  devolucion,
  retenido: (30 - Number(devolucion)).toFixed(2),
});
const A_LAS = { 18: "2026-12-12T23:00:00.000Z", 19: "2026-12-13T00:00:00.000Z", 20: "2026-12-13T01:00:00.000Z" };

/** De 18:00 a 21:00, cancelada a las 18:30 del día anterior: 100 % desde 24 h y 50 % desde 6 h. */
const EL_DIA_ANTERIOR: PrevisionDeCancelacion = {
  ...PREVISION,
  pagado: "100.00",
  desdeHoras: 6,
  porcentaje: 50,
  formas: ["DINERO", "CREDITO"],
  devolucionDelAnticipo: "75.00",
  excedente: "10.00",
  retenido: "15.00",
  totalADevolver: "85.00",
  turnos: [hora(A_LAS[18], [1410, 6, 50], "15.00"), hora(A_LAS[19], [1470, 24, 100], "30.00"), hora(A_LAS[20], [1530, 24, 100], "30.00")],
};

/** La misma reserva cancelada a las 12:30 del mismo día: la de 18:00 cae en 0 %. */
const EL_MISMO_DIA: PrevisionDeCancelacion = {
  ...EL_DIA_ANTERIOR,
  desdeHoras: 0,
  porcentaje: 0,
  devolucionDelAnticipo: "30.00",
  retenido: "60.00",
  totalADevolver: "40.00",
  turnos: [hora(A_LAS[18], [330, 0, 0], "0.00"), hora(A_LAS[19], [390, 6, 50], "15.00"), hora(A_LAS[20], [450, 6, 50], "15.00")],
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

  describe("con varias horas", () => {
    const LISTA = { name: "Lo que pasa con cada hora" };

    it("dice cuánto falta para cada hora y cuánto devuelve, y que lo pagado de más se devuelve", () => {
      render(<DesgloseDeCancelacion prevision={EL_DIA_ANTERIOR} eleccion={{}} alElegir={() => undefined} />);

      expect(screen.getByText("Pagaste S/ 100.00. Cada hora sigue la regla según cuánto falta para su inicio:")).toBeInTheDocument();
      const horas = screen.getAllByRole("listitem").map((item) => item.textContent);
      expect(screen.getByRole("list", LISTA)).toBeInTheDocument();
      expect(horas).toEqual([
        "18:00 · faltan 23 h 30 min: se devuelve el 50 %, S/ 15.00; se retiene S/ 15.00",
        "19:00 · faltan 24 h 30 min: se devuelve el 100 %, S/ 30.00",
        "20:00 · faltan 25 h 30 min: se devuelve el 100 %, S/ 30.00",
      ]);
      expect(screen.getByText("Lo pagado de más (S/ 10.00) se devuelve.")).toBeInTheDocument();
    });

    it("una hora que cae en 0 % retiene su parte", () => {
      render(<DesgloseDeCancelacion prevision={EL_MISMO_DIA} eleccion={{}} alElegir={() => undefined} voz="personal" />);

      expect(screen.getByText("El cliente pagó S/ 100.00. Cada hora sigue la regla según cuánto falta para su inicio:")).toBeInTheDocument();
      expect(screen.getByRole("list", LISTA)).toHaveTextContent("18:00 · faltan 5 h 30 min: se retiene S/ 30.00");
    });

    it("por una falla del local no detalla las horas: se devuelve todo", () => {
      render(<DesgloseDeCancelacion prevision={EL_MISMO_DIA} eleccion={{}} alElegir={() => undefined} voz="personal" porFalla />);

      expect(screen.getByText("El cliente pagó S/ 100.00. Por una falla del local se devuelve el 100 % de lo pagado.")).toBeInTheDocument();
      expect(screen.queryByRole("list", LISTA)).not.toBeInTheDocument();
    });
  });

  describe("a los medios con que se pagó", () => {
    const CON_QR: PrevisionDeCancelacion = {
      ...PREVISION,
      // Con tarjeta el server no ofrece «todo en recepción»: solo vuelve a ella o va como crédito.
      formas: ["A_SUS_MEDIOS", "CREDITO"],
      aSusMedios: [
        { medio: "TARJETA", monto: "30.00", vuelveSolo: true },
        { medio: "BILLETERA", monto: "10.00", vuelveSolo: false },
      ],
    };

    it("ofrece las formas que da el server y dice cuánto vuelve a cada medio, marcando lo pagado con QR", () => {
      render(<DesgloseDeCancelacion prevision={CON_QR} eleccion={{ forma: "A_SUS_MEDIOS" }} alElegir={() => undefined} />);

      expect(screen.getByRole("radio", { name: /^A los medios con que pagaste/ })).toBeChecked();
      expect(screen.queryByRole("radio", { name: /^Todo en recepción/ })).not.toBeInTheDocument();
      expect(screen.getByRole("radio", { name: /^Todo como crédito/ })).toBeInTheDocument();
      expect(screen.getByText("Tarjeta: S/ 30.00, vuelve sola")).toBeInTheDocument();
      expect(screen.getByText("Pagado con QR: S/ 10.00, no se devuelve al QR")).toBeInTheDocument();
    });

    it("lo pagado con crédito vuelve solo al crédito", () => {
      const conCredito: PrevisionDeCancelacion = {
        ...CON_QR,
        aSusMedios: [
          { medio: "CREDITO", monto: "10.00", vuelveSolo: true },
          { medio: "EN_EL_LOCAL", monto: "30.00", vuelveSolo: false },
        ],
      };

      render(<DesgloseDeCancelacion prevision={conCredito} eleccion={{ forma: "A_SUS_MEDIOS" }} alElegir={() => undefined} />);

      expect(screen.getByText("Pagado con crédito: S/ 10.00, vuelve solo a tu crédito")).toBeInTheDocument();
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
