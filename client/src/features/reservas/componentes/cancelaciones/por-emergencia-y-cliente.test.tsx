import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { unaReservaEnMiLista } from "../../../../../test/features/reservas/mis-reservas-de-prueba";
import { buscarReservasDelCliente, consultarEmergencias } from "../../servicios/cancelaciones.api";
import { BuscarReservasDelCliente } from "./buscar-reservas-del-cliente";
import { PorEmergencia } from "./por-emergencia";

vi.mock("../../servicios/cancelaciones.api", () => ({ consultarEmergencias: vi.fn(), buscarReservasDelCliente: vi.fn() }));

const AFECTADA = {
  codigo: "7K3Q9X",
  estado: "CONFIRMADA" as const,
  cliente: { nombre: "Lucía Torres", celular: "987654321" },
  cancha: "Cancha 1",
  inicio: "2026-12-05T00:00:00.000Z",
  fin: "2026-12-05T01:00:00.000Z",
  bloqueo: { motivo: "Se rompió la malla del arco.", inicio: "2026-12-04T23:00:00.000Z", fin: "2026-12-05T03:00:00.000Z" },
};

describe("PorEmergencia", () => {
  beforeEach(() => vi.resetAllMocks());

  it("recepción puede reubicar la reserva afectada y volver después a «Cancelaciones»", async () => {
    vi.mocked(consultarEmergencias).mockResolvedValue({ tipo: "consultado", valor: { afectadas: [AFECTADA] } });

    render(<PorEmergencia panel="/recepcion" />);

    const afectada = await screen.findByRole("article", { name: /7K3Q9X/ });
    expect(within(afectada).getByRole("link", { name: "Reubicar" })).toHaveAttribute("href", "/recepcion/reservas/7K3Q9X/reubicacion?desde=cancelaciones");
  });

  it("administración también puede reubicar o cancelar por falla del local desde «Emergencias»", async () => {
    vi.mocked(consultarEmergencias).mockResolvedValue({ tipo: "consultado", valor: { afectadas: [AFECTADA] } });

    render(<PorEmergencia panel="/administracion" />);

    const afectada = await screen.findByRole("article", { name: /7K3Q9X/ });
    expect(within(afectada).getByRole("link", { name: "Reubicar" })).toHaveAttribute(
      "href",
      "/administracion/reservas/7K3Q9X/reubicacion?desde=cancelaciones",
    );
    expect(within(afectada).getByRole("link", { name: "Cancelar por falla del local" })).toBeInTheDocument();
  });

  it("muestra cada reserva afectada con el motivo del bloqueo y la lleva a cancelar por falla del local", async () => {
    vi.mocked(consultarEmergencias).mockResolvedValue({ tipo: "consultado", valor: { afectadas: [AFECTADA] } });

    render(<PorEmergencia panel="/recepcion" />);

    const afectada = await screen.findByRole("article", { name: /7K3Q9X/ });
    expect(afectada).toHaveTextContent("Se rompió la malla del arco.");
    expect(within(afectada).getByRole("link", { name: "Cancelar por falla del local" })).toHaveAttribute(
      "href",
      "/recepcion/reservas/7K3Q9X/cancelacion?motivo=FALLA_DEL_LOCAL&desde=cancelaciones",
    );
  });

  it("sin reservas afectadas lo dice", async () => {
    vi.mocked(consultarEmergencias).mockResolvedValue({ tipo: "consultado", valor: { afectadas: [] } });

    render(<PorEmergencia panel="/administracion" />);

    expect(await screen.findByText("Ninguna reserva por jugar se cruza con un bloqueo de emergencia.")).toBeInTheDocument();
  });
});

describe("BuscarReservasDelCliente", () => {
  beforeEach(() => vi.resetAllMocks());

  it("busca por documento y muestra sus reservas por jugar, cada una con «Cancelar»", async () => {
    const usuario = userEvent.setup();
    vi.mocked(buscarReservasDelCliente).mockResolvedValue({
      tipo: "aceptado",
      cuerpo: { clientes: [{ cliente: { nombre: "Lucía Torres", tipoDocumento: "DNI", numeroDocumento: "40000001", tieneCuenta: true }, proximas: [unaReservaEnMiLista()] }] },
    });
    render(<BuscarReservasDelCliente panel="/recepcion" />);

    await usuario.type(screen.getByLabelText(/^Número de documento/), "40000001");
    await usuario.click(screen.getByRole("button", { name: "Buscar" }));

    const cliente = await screen.findByRole("region", { name: "Lucía Torres · Cuenta web" });
    expect(within(cliente).getByRole("link", { name: /Cancelar/ })).toHaveAttribute("href", "/recepcion/reservas/7K3Q9X/cancelacion?desde=cancelaciones");
  });

  it("con la ficha sin cuenta y la cuenta web del mismo documento, muestra las dos por separado con sus reservas", async () => {
    const usuario = userEvent.setup();
    const documento = { tipoDocumento: "DNI", numeroDocumento: "40000001" };
    vi.mocked(buscarReservasDelCliente).mockResolvedValue({
      tipo: "aceptado",
      cuerpo: {
        clientes: [
          { cliente: { nombre: "Lucía Torres", ...documento, tieneCuenta: false }, proximas: [unaReservaEnMiLista({ codigo: "AAAAAA" })] },
          { cliente: { nombre: "Lucía Torres", ...documento, tieneCuenta: true }, proximas: [unaReservaEnMiLista({ codigo: "BBBBBB" })] },
        ],
      },
    });
    render(<BuscarReservasDelCliente panel="/recepcion" />);

    await usuario.type(screen.getByLabelText(/^Número de documento/), "40000001");
    await usuario.click(screen.getByRole("button", { name: "Buscar" }));

    const sinCuenta = await screen.findByRole("region", { name: "Lucía Torres · Sin cuenta" });
    const conCuenta = screen.getByRole("region", { name: "Lucía Torres · Cuenta web" });
    expect(within(sinCuenta).getByRole("link", { name: "Cancelar la reserva AAAAAA" })).toBeInTheDocument();
    expect(within(conCuenta).getByRole("link", { name: "Cancelar la reserva BBBBBB" })).toBeInTheDocument();
    expect(within(sinCuenta).getByText("Sin cuenta")).toBeInTheDocument();
    expect(within(conCuenta).getByText("Cuenta web")).toBeInTheDocument();
  });

  it("si el cliente no tiene reservas por jugar o no se encuentra, lo dice", async () => {
    const usuario = userEvent.setup();
    vi.mocked(buscarReservasDelCliente).mockResolvedValueOnce({
      tipo: "aceptado",
      cuerpo: { clientes: [{ cliente: { nombre: "Lucía Torres", tipoDocumento: "DNI", numeroDocumento: "40000001", tieneCuenta: true }, proximas: [] }] },
    });
    render(<BuscarReservasDelCliente panel="/recepcion" />);

    await usuario.type(screen.getByLabelText(/^Número de documento/), "40000001");
    await usuario.click(screen.getByRole("button", { name: "Buscar" }));
    expect(await screen.findByText("No tiene reservas por jugar.")).toBeInTheDocument();

    vi.mocked(buscarReservasDelCliente).mockResolvedValueOnce({ tipo: "aceptado", cuerpo: { clientes: [] } });
    await usuario.click(screen.getByRole("button", { name: "Buscar" }));
    expect(await screen.findByText("No se encontraron clientes.")).toBeInTheDocument();
  });
});
