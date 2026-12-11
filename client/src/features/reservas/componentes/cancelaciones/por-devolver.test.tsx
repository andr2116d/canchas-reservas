import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import { consultarPorDevolver, habilitarCredito, registrarDevolucion } from "../../servicios/cancelaciones.api";
import type { CompensacionPendiente } from "../../servicios/cancelaciones";
import { ListaPorDevolver, usePorDevolver } from "./por-devolver";

function PorDevolver() {
  return <ListaPorDevolver {...usePorDevolver()} />;
}

vi.mock("../../servicios/cancelaciones.api", () => ({ consultarPorDevolver: vi.fn(), registrarDevolucion: vi.fn(), habilitarCredito: vi.fn() }));

function unaCompensacion(cambios: Partial<CompensacionPendiente> = {}): CompensacionPendiente {
  return {
    codigo: "DNR234",
    cliente: { nombre: "Lucía Torres", celular: "987654321" },
    cancha: "Cancha 1",
    inicio: "2026-12-05T00:00:00.000Z",
    fin: "2026-12-05T01:00:00.000Z",
    motivo: "A_PEDIDO_DEL_CLIENTE",
    canceladaEn: "2026-12-01T15:00:00.000Z",
    forma: "DINERO",
    importe: "40.00",
    entregado: "0.00",
    pendiente: "40.00",
    estado: "PENDIENTE",
    metodoDelPago: "EFECTIVO",
    devolverHasta: "2026-12-22",
    diasHabilesRestantes: 14,
    ...cambios,
  };
}

const mostrar = (porDevolver = [unaCompensacion(), unaCompensacion({ codigo: "CRD234", forma: "CREDITO", motivo: "FALLA_DEL_LOCAL" })]) => {
  vi.mocked(consultarPorDevolver).mockResolvedValue({ tipo: "consultado", valor: { porDevolver } });
  render(<PorDevolver />, { wrapper: ProveedorDeAvisos });
  return userEvent.setup();
};
const tarjeta = (codigo: string) => screen.findByRole("article", { name: new RegExp(codigo) });

describe("PorDevolver", () => {
  beforeEach(() => vi.resetAllMocks());

  it("muestra cada compensación con el cliente para llamarlo, el motivo, lo que falta y cómo se paga", async () => {
    mostrar();

    const enDinero = await tarjeta("DNR234");
    expect(enDinero).toHaveTextContent("Lucía Torres");
    expect(within(enDinero).getByRole("link", { name: "987 654 321" })).toHaveAttribute("href", "tel:+51987654321");
    expect(enDinero).toHaveTextContent("A pedido del cliente");
    expect(enDinero).toHaveTextContent("Devolución en dinero");
    expect(enDinero).toHaveTextContent("Falta entregar S/ 40.00");
    expect(enDinero).toHaveTextContent("Pagó en efectivo");
    expect(within(await tarjeta("CRD234")).getByRole("button", { name: "Habilitar crédito" })).toBeInTheDocument();
  });

  it("dice cuántos días hábiles quedan del plazo para devolver y hasta qué día", async () => {
    mostrar([unaCompensacion(), unaCompensacion({ codigo: "TRD234", diasHabilesRestantes: 2 })]);

    expect(await tarjeta("DNR234")).toHaveTextContent("Quedan 14 días hábiles para devolver, hasta el 22/12");
    expect(within(await tarjeta("TRD234")).getByText(/Quedan 2 días hábiles/)).toHaveClass("text-[#7a4d00]");
  });

  it("si el plazo venció lo dice en rojo con los días hábiles de atraso", async () => {
    mostrar([unaCompensacion({ diasHabilesRestantes: -2 })]);

    const aviso = within(await tarjeta("DNR234")).getByText(/Venció el 22\/12/);
    expect(aviso).toHaveTextContent("Venció el 22/12, hace 2 días hábiles");
    expect(aviso).toHaveClass("text-error");
  });

  it("sin nada pendiente lo dice", async () => {
    mostrar([]);

    expect(await screen.findByText("No hay devoluciones ni créditos pendientes.")).toBeInTheDocument();
  });

  it("registra una devolución con el monto pendiente y el método con que pagó, y vuelve a pedir la lista", async () => {
    const usuario = mostrar();
    vi.mocked(registrarDevolucion).mockResolvedValue({ tipo: "aceptado", cuerpo: {} });

    await usuario.click(within(await tarjeta("DNR234")).getByRole("button", { name: "Registrar devolución" }));
    const formulario = screen.getByRole("dialog", { name: "Devolución de la reserva DNR234" });
    expect(within(formulario).getByLabelText(/^Monto/)).toHaveValue("40.00");
    expect(within(formulario).getByLabelText(/^Método/)).toHaveValue("EFECTIVO");
    await usuario.click(within(formulario).getByRole("button", { name: "Registrar devolución" }));

    expect(registrarDevolucion).toHaveBeenCalledWith("DNR234", { monto: "40.00", metodo: "EFECTIVO" });
    expect(await screen.findByRole("status")).toHaveTextContent("Devolución registrada.");
    expect(consultarPorDevolver).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("button", { name: "Ver comprobantes de la devolución" })).toBeVisible();
  });

  it("al volver a abrir la devolución propone lo que falta ahora, no lo de la vez anterior", async () => {
    const usuario = mostrar();
    vi.mocked(registrarDevolucion).mockResolvedValue({ tipo: "aceptado", cuerpo: {} });
    vi.mocked(consultarPorDevolver).mockResolvedValue({
      tipo: "consultado",
      valor: { porDevolver: [unaCompensacion({ entregado: "10.00", pendiente: "30.00", estado: "PARCIAL" })] },
    });
    await usuario.click(within(await tarjeta("DNR234")).getByRole("button", { name: "Registrar devolución" }));
    const formulario = () => screen.getByRole("dialog", { name: "Devolución de la reserva DNR234" });
    await usuario.clear(within(formulario()).getByLabelText(/^Monto/));
    await usuario.type(within(formulario()).getByLabelText(/^Monto/), "10");
    await usuario.click(within(formulario()).getByRole("button", { name: "Registrar devolución" }));
    expect(await within(await tarjeta("DNR234")).findByText(/Falta entregar S\/ 30\.00/)).toBeInTheDocument();

    await usuario.click(within(await tarjeta("DNR234")).getByRole("button", { name: "Registrar devolución" }));

    expect(within(formulario()).getByLabelText(/^Monto/)).toHaveValue("30.00");
  });

  it("no deja devolver más de lo pendiente", async () => {
    const usuario = mostrar();
    await usuario.click(within(await tarjeta("DNR234")).getByRole("button", { name: "Registrar devolución" }));
    const formulario = screen.getByRole("dialog", { name: "Devolución de la reserva DNR234" });

    await usuario.clear(within(formulario).getByLabelText(/^Monto/));
    await usuario.type(within(formulario).getByLabelText(/^Monto/), "41");
    await usuario.click(within(formulario).getByRole("button", { name: "Registrar devolución" }));

    expect(await within(formulario).findByText("Corrige el monto. El máximo es S/ 40.00.")).toBeInTheDocument();
    expect(registrarDevolucion).not.toHaveBeenCalled();
  });

  it("habilita un crédito después de confirmarlo", async () => {
    const usuario = mostrar();
    vi.mocked(habilitarCredito).mockResolvedValue({ tipo: "aceptado", cuerpo: {} });

    await usuario.click(within(await tarjeta("CRD234")).getByRole("button", { name: "Habilitar crédito" }));
    const confirmacion = screen.getByRole("dialog", { name: "Crédito de la reserva CRD234" });
    expect(confirmacion).toHaveTextContent("Lucía Torres tendrá S/ 40.00 de crédito para su próxima reserva. No vence.");
    await usuario.click(within(confirmacion).getByRole("button", { name: "Habilitar crédito" }));

    expect(habilitarCredito).toHaveBeenCalledWith("CRD234");
    expect(await screen.findByRole("status")).toHaveTextContent("Crédito habilitado.");
  });
});
