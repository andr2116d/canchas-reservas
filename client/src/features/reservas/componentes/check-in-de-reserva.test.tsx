import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { consultarCheckIn, type DetalleDelCheckIn } from "../servicios/check-in.api";
import { consultarIdentidad } from "../servicios/identidad-del-cliente.api";
import { CheckInDeReserva } from "./check-in-de-reserva";

vi.mock("../servicios/check-in.api", () => ({ consultarCheckIn: vi.fn(), registrarCheckIn: vi.fn() }));
vi.mock("../servicios/identidad-del-cliente.api", () => ({ consultarIdentidad: vi.fn(), validarIdentidad: vi.fn() }));
const consultarCheckInSimulado = vi.mocked(consultarCheckIn);
vi.mocked(consultarIdentidad).mockResolvedValue({
  tipo: "aceptado",
  cuerpo: { nombres: "Valeria", apellidos: "Leon Paredes", tipoDocumento: "DNI", validadaEn: null },
});

function conDetalle(identidadValidada: boolean, tipo: DetalleDelCheckIn["tipo"] = "listo") {
  const titular = { id: 7, identidadValidada };
  const cuerpo: DetalleDelCheckIn =
    tipo === "listo"
      ? { tipo, codigo: "ABC234", titular, precio: "80.00", pagado: "80.00", saldo: "0.00" }
      : { tipo, codigo: "ABC234", titular, checkInEn: "2026-12-06T23:30:00.000Z" };
  consultarCheckInSimulado.mockResolvedValue({ tipo: "aceptado", cuerpo });
}

describe("CheckInDeReserva", () => {
  afterEach(() => vi.clearAllMocks());

  it("antes de la ventana avisa desde cuándo se puede, sin mostrarlo como error", async () => {
    consultarCheckInSimulado.mockResolvedValue({ tipo: "rechazado", estado: 409, mensaje: "El check-in se puede hacer desde las 15:30.", errores: {} });
    render(<CheckInDeReserva codigo="ABC234" />);

    expect(await screen.findByRole("status")).toHaveTextContent("El check-in se puede hacer desde las 15:30.");
    expect(screen.getByRole("heading", { name: "Reserva ABC234" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("junto al check-in ofrece validar la cuenta del titular si falta", async () => {
    conDetalle(false);
    render(<CheckInDeReserva codigo="ABC234" />);

    expect(await screen.findByRole("button", { name: "Hacer check-in" })).toBeVisible();
    expect(await screen.findByRole("heading", { name: "Cuenta por validar" })).toBeVisible();
  });

  it("también la ofrece si el check-in ya se hizo", async () => {
    conDetalle(false, "ya-realizado");
    render(<CheckInDeReserva codigo="ABC234" />);

    expect(await screen.findByRole("heading", { name: "El check-in ya se hizo" })).toBeVisible();
    expect(await screen.findByRole("heading", { name: "Cuenta por validar" })).toBeVisible();
  });

  it("con la cuenta validada no pide nada más", async () => {
    conDetalle(true);
    render(<CheckInDeReserva codigo="ABC234" />);

    await screen.findByRole("button", { name: "Hacer check-in" });
    expect(screen.queryByRole("heading", { name: "Cuenta por validar" })).not.toBeInTheDocument();
    expect(consultarIdentidad).not.toHaveBeenCalled();
  });
});
