import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import { cancelarReserva, preverCancelacion } from "../servicios/cancelacion.api";
import type { PrevisionDeCancelacion } from "../servicios/reservas";
import { CancelarReserva } from "./cancelar-reserva";

vi.mock("../servicios/cancelacion.api", () => ({ preverCancelacion: vi.fn(), cancelarReserva: vi.fn() }));

const CON_TIEMPO: PrevisionDeCancelacion = {
  pagado: "40.00",
  desdeHoras: 24,
  porcentaje: 100,
  formas: ["DINERO", "CREDITO"],
  aSusMedios: null,
  devolucionDelAnticipo: "40.00",
  excedente: "0.00",
  retenido: "0.00",
  totalADevolver: "40.00",
  turnos: [{ inicio: "2026-12-05T00:00:00.000Z", minutosDeAnticipacion: 1800, desdeHoras: 24, porcentaje: 100, anticipo: "40.00", devolucion: "40.00", retenido: "0.00" }],
};
const TARDE: PrevisionDeCancelacion = { ...CON_TIEMPO, desdeHoras: 0, porcentaje: 0, formas: [], devolucionDelAnticipo: "0.00", retenido: "40.00", totalADevolver: "0.00" };

async function abrir(prevision: PrevisionDeCancelacion = CON_TIEMPO) {
  const usuario = userEvent.setup();
  vi.mocked(preverCancelacion).mockResolvedValue({ tipo: "prevista", prevision });
  render(<CancelarReserva codigo="7K3Q9X" />, { wrapper: ProveedorDeAvisos });
  await usuario.click(screen.getByRole("button", { name: "Cancelar reserva" }));
  return { usuario, tarjeta: await screen.findByRole("dialog", { name: "Cancelar la reserva 7K3Q9X" }) };
}

describe("CancelarReserva", () => {
  beforeEach(() => vi.resetAllMocks());

  it("antes de confirmar muestra lo pagado, el rango de la regla y lo que se devuelve y se retiene", async () => {
    const { tarjeta } = await abrir();

    expect(tarjeta).toHaveTextContent("Pagaste S/ 40.00");
    expect(tarjeta).toHaveTextContent("Cancelas con 24 h o más de anticipación: se devuelve el 100 % del adelanto.");
    expect(within(tarjeta).getByText("Se devuelve").nextElementSibling).toHaveTextContent("S/ 40.00");
    expect(within(tarjeta).getByText("Se retiene").nextElementSibling).toHaveTextContent("S/ 0.00");
    expect(tarjeta).toHaveTextContent("La devolución se hace en un máximo de 15 días hábiles");
  });

  it("si el rango ofrece crédito y nada vuelve solo, se elige entre recepción y crédito, sin nada marcado", async () => {
    const { usuario, tarjeta } = await abrir();
    vi.mocked(cancelarReserva).mockResolvedValue({ tipo: "cancelada" });
    const dinero = within(tarjeta).getByRole("radio", { name: /Todo en recepción/ });
    expect(dinero).not.toBeChecked();

    await usuario.click(within(tarjeta).getByRole("button", { name: "Confirmar cancelación" }));
    expect(await within(tarjeta).findByText("Elige cómo recibir la devolución.")).toBeInTheDocument();
    expect(cancelarReserva).not.toHaveBeenCalled();

    await usuario.click(within(tarjeta).getByRole("radio", { name: /Todo como crédito/ }));
    await usuario.click(within(tarjeta).getByRole("button", { name: "Confirmar cancelación" }));

    expect(cancelarReserva).toHaveBeenCalledWith("7K3Q9X", { forma: "CREDITO", totalADevolver: "40.00" });
    expect(await screen.findByRole("status")).toHaveTextContent("Reserva cancelada.");
  });

  it("con tarjeta y QR marca devolver a los medios y pide elegir cómo recibir lo pagado con QR", async () => {
    const { usuario, tarjeta } = await abrir({
      ...CON_TIEMPO,
      formas: ["A_SUS_MEDIOS", "DINERO", "CREDITO"],
      aSusMedios: [
        { medio: "TARJETA", monto: "30.00", vuelveSolo: true },
        { medio: "BILLETERA", monto: "10.00", vuelveSolo: false },
      ],
    });
    vi.mocked(cancelarReserva).mockResolvedValue({ tipo: "cancelada" });
    expect(within(tarjeta).getByRole("radio", { name: /^A los medios con que pagaste/ })).toBeChecked();

    await usuario.click(within(tarjeta).getByRole("button", { name: "Confirmar cancelación" }));
    expect(await within(tarjeta).findByText("Elige si lo pagado con QR va como crédito o en recepción.")).toBeInTheDocument();
    await usuario.click(within(tarjeta).getByRole("radio", { name: /^En recepción/ }));
    await usuario.click(within(tarjeta).getByRole("button", { name: "Confirmar cancelación" }));

    expect(cancelarReserva).toHaveBeenCalledWith("7K3Q9X", { forma: "A_SUS_MEDIOS", restoEn: "DINERO", totalADevolver: "40.00" });
  });

  it("si no hay nada que devolver, lo dice y confirma sin elegir forma", async () => {
    const { usuario, tarjeta } = await abrir(TARDE);
    vi.mocked(cancelarReserva).mockResolvedValue({ tipo: "cancelada" });

    expect(tarjeta).toHaveTextContent("El adelanto se retiene: no hay nada que devolver.");
    expect(within(tarjeta).queryByRole("radio")).not.toBeInTheDocument();
    await usuario.click(within(tarjeta).getByRole("button", { name: "Confirmar cancelación" }));

    expect(cancelarReserva).toHaveBeenCalledWith("7K3Q9X", { totalADevolver: "0.00" });
  });

  it("si el resultado cambió al confirmar, muestra el nuevo y pide confirmar otra vez", async () => {
    const { usuario, tarjeta } = await abrir();
    vi.mocked(cancelarReserva).mockResolvedValue({ tipo: "cambio", mensaje: "Lo que se devuelve cambió. Revisa los montos nuevos y confirma otra vez.", prevision: TARDE });
    await usuario.click(within(tarjeta).getByRole("radio", { name: /Todo en recepción/ }));

    await usuario.click(within(tarjeta).getByRole("button", { name: "Confirmar cancelación" }));

    expect(await within(tarjeta).findByText("Lo que se devuelve cambió. Revisa los montos nuevos y confirma otra vez.")).toBeInTheDocument();
    expect(within(tarjeta).getByText("Se retiene").nextElementSibling).toHaveTextContent("S/ 40.00");
  });

  it("al abrirla otra vez no muestra el cálculo anterior mientras llega el nuevo", async () => {
    const { usuario, tarjeta } = await abrir();
    await usuario.click(within(tarjeta).getByRole("button", { name: "Volver" }));
    vi.mocked(preverCancelacion).mockReturnValue(new Promise(() => undefined));

    await usuario.click(screen.getByRole("button", { name: "Cancelar reserva" }));

    expect(screen.getByRole("dialog", { name: "Cancelar la reserva 7K3Q9X" })).not.toHaveTextContent("Pagaste S/ 40.00");
    expect(screen.queryByRole("button", { name: "Confirmar cancelación" })).not.toBeInTheDocument();
  });

  it("si ya no se puede cancelar, dice por qué", async () => {
    const usuario = userEvent.setup();
    vi.mocked(preverCancelacion).mockResolvedValue({ tipo: "error", mensaje: "La reserva ya empezó: ya no se puede cancelar." });
    render(<CancelarReserva codigo="7K3Q9X" />, { wrapper: ProveedorDeAvisos });

    await usuario.click(screen.getByRole("button", { name: "Cancelar reserva" }));

    expect(await screen.findByText("La reserva ya empezó: ya no se puede cancelar.")).toBeInTheDocument();
  });
});
