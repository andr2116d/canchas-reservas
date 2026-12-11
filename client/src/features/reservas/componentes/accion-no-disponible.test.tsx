import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AccionNoDisponible } from "./accion-no-disponible";

describe("AccionNoDisponible", () => {
  it("con un 409 explica el motivo como aviso, no como error, y nombra la reserva", () => {
    const rechazo = { tipo: "rechazado" as const, estado: 409, mensaje: "El check-in se puede hacer desde las 15:30.", errores: {} };
    render(<AccionNoDisponible codigo="ABC234" respuesta={rechazo} alConsultar={vi.fn()} />);

    expect(screen.getByRole("heading", { name: "Reserva ABC234" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("El check-in se puede hacer desde las 15:30.");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("sin conexión lo muestra como error", () => {
    render(<AccionNoDisponible codigo="ABC234" respuesta={{ tipo: "sin-conexion", mensaje: "Sin conexión." }} alConsultar={vi.fn()} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Sin conexión.");
  });

  it("un rechazo que no es 409 también es un error", () => {
    const rechazo = { tipo: "rechazado" as const, estado: 404, mensaje: "Esta reserva no existe.", errores: {} };
    render(<AccionNoDisponible codigo="ABC234" respuesta={rechazo} alConsultar={vi.fn()} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Esta reserva no existe.");
  });

  it("deja volver a consultar", async () => {
    const alConsultar = vi.fn();
    const rechazo = { tipo: "rechazado" as const, estado: 409, mensaje: "Todavía no.", errores: {} };
    render(<AccionNoDisponible codigo="ABC234" respuesta={rechazo} alConsultar={alConsultar} />);

    await userEvent.setup().click(screen.getByRole("button", { name: "Consultar de nuevo" }));

    expect(alConsultar).toHaveBeenCalledOnce();
  });
});
