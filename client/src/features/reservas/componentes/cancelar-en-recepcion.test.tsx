import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import { cancelarEnRecepcion, preverEnRecepcion } from "../servicios/cancelaciones.api";
import type { PrevisionEnRecepcion } from "../servicios/cancelaciones";
import { CancelarEnRecepcion } from "./cancelar-en-recepcion";

const navegar = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navegar }));
vi.mock("../servicios/cancelaciones.api", () => ({ preverEnRecepcion: vi.fn(), cancelarEnRecepcion: vi.fn() }));

const RESERVA = { codigo: "7K3Q9X", cliente: "Lucía Torres", cancha: "Cancha 1", fecha: "2026-12-05", desde: "19:00", hasta: "20:00" };
const A_PEDIDO: PrevisionEnRecepcion = { reserva: RESERVA, pagado: "40.00", desdeHoras: 0, porcentaje: 0, formas: [], aSusMedios: null, devolucionDelAnticipo: "0.00", excedente: "0.00", retenido: "40.00", totalADevolver: "0.00", turnos: [{ inicio: "2026-12-05T00:00:00.000Z", minutosDeAnticipacion: 60, desdeHoras: 0, porcentaje: 0, anticipo: "40.00", devolucion: "0.00", retenido: "40.00" }] };
const POR_FALLA: PrevisionEnRecepcion = { ...A_PEDIDO, porcentaje: 100, formas: ["DINERO", "CREDITO"], retenido: "0.00", totalADevolver: "40.00" };
const FALLA = "Se cortó la luz en toda la cuadra.";

function mostrar(motivo?: "FALLA_DEL_LOCAL") {
  vi.mocked(preverEnRecepcion).mockImplementation((_codigo, elegido) =>
    Promise.resolve({ tipo: "prevista", prevision: elegido === "FALLA_DEL_LOCAL" ? POR_FALLA : A_PEDIDO }),
  );
  render(<CancelarEnRecepcion codigo="7K3Q9X" motivoInicial={motivo} volverA="/recepcion" reubicarEn="/recepcion/reservas/7K3Q9X/reubicacion" />, { wrapper: ProveedorDeAvisos });
  return userEvent.setup();
}

describe("CancelarEnRecepcion", () => {
  beforeEach(() => vi.resetAllMocks());

  it("muestra la reserva para confirmar que es la correcta y lo que pasaría a pedido del cliente", async () => {
    mostrar();

    const turno = await screen.findByRole("region", { name: "Reserva 7K3Q9X" });
    expect(turno).toHaveTextContent("Lucía Torres");
    expect(turno).toHaveTextContent("Cancha 1");
    expect(screen.getByRole("radio", { name: /A pedido del cliente/ })).toBeChecked();
    expect(await screen.findByText(/El adelanto se retiene: no hay nada que devolver/)).toBeInTheDocument();
  });

  it("por una falla del local pide qué falló y ofrece reubicar, dinero o crédito por el 100 %", async () => {
    const usuario = mostrar();
    await screen.findByRole("region", { name: "Reserva 7K3Q9X" });
    expect(screen.queryByRole("link", { name: "Reubicar en otra cancha" })).not.toBeInTheDocument();

    await usuario.click(screen.getByRole("radio", { name: /Falla del local/ }));

    expect(preverEnRecepcion).toHaveBeenLastCalledWith("7K3Q9X", "FALLA_DEL_LOCAL");
    expect(await screen.findByText(/Por una falla del local se devuelve el 100 % de lo pagado/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Reubicar en otra cancha" })).toHaveAttribute("href", "/recepcion/reservas/7K3Q9X/reubicacion");
    expect(screen.getByLabelText(/^Qué falló/)).toBeInTheDocument();
  });

  it("confirma con el motivo, la descripción y la forma, avisa y vuelve", async () => {
    const usuario = mostrar("FALLA_DEL_LOCAL");
    vi.mocked(cancelarEnRecepcion).mockResolvedValue({ tipo: "cancelada" });
    await screen.findByText(/se devuelve el 100 % de lo pagado/);

    await usuario.type(screen.getByLabelText(/^Qué falló/), FALLA);
    await usuario.click(screen.getByRole("radio", { name: /Todo como crédito/ }));
    await usuario.click(screen.getByRole("button", { name: "Confirmar cancelación" }));

    expect(cancelarEnRecepcion).toHaveBeenCalledWith("7K3Q9X", { motivo: "FALLA_DEL_LOCAL", descripcion: FALLA, forma: "CREDITO", totalADevolver: "40.00" });
    expect(await screen.findByRole("status")).toHaveTextContent("Reserva cancelada.");
    await waitFor(() => expect(navegar.push).toHaveBeenCalledWith("/recepcion"));
  });

  it("si el server rechaza la descripción, lo dice junto al campo", async () => {
    const usuario = mostrar("FALLA_DEL_LOCAL");
    vi.mocked(cancelarEnRecepcion).mockResolvedValue({ tipo: "rechazada", mensaje: "Revisa los datos.", errores: { descripcion: "Describe la falla del local en 10 a 300 caracteres." } });
    await screen.findByText(/se devuelve el 100 % de lo pagado/);

    await usuario.click(screen.getByRole("radio", { name: /Todo en recepción/ }));
    await usuario.click(screen.getByRole("button", { name: "Confirmar cancelación" }));

    expect(await screen.findByText("Describe la falla del local en 10 a 300 caracteres.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Qué falló/)).toHaveAttribute("aria-invalid", "true");
  });

  it("si ya no se puede cancelar, dice por qué y no ofrece confirmar", async () => {
    vi.mocked(preverEnRecepcion).mockResolvedValue({ tipo: "error", mensaje: "La reserva está finalizada: ya no se puede cancelar." });
    render(<CancelarEnRecepcion codigo="7K3Q9X" volverA="/recepcion" />, { wrapper: ProveedorDeAvisos });

    expect(await screen.findByText("La reserva está finalizada: ya no se puede cancelar.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirmar cancelación" })).not.toBeInTheDocument();
    expect(within(document.body).queryByRole("region", { name: /Reserva/ })).not.toBeInTheDocument();
  });
});
