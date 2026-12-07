import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { confirmarCierre, revisarCierre, type RevisionDelCierre } from "../servicios/finalizacion.api";
import { FinalizarTurno } from "./finalizar-turno";

vi.mock("../servicios/finalizacion.api", () => ({ revisarCierre: vi.fn(), confirmarCierre: vi.fn() }));

function unaRevision(cambios: Partial<RevisionDelCierre> = {}): RevisionDelCierre {
  return {
    codigo: "7K3Q9X",
    checkInEn: "2026-12-05T23:50:00.000Z",
    fin: "2026-12-06T01:00:00.000Z",
    ahora: "2026-12-06T00:40:00.000Z",
    puedeEditarHora: false,
    faltantes: {},
    ...cambios,
  };
}

function mostrar(revision = unaRevision()) {
  vi.mocked(revisarCierre).mockResolvedValue({ tipo: "aceptado", cuerpo: revision });
  render(<FinalizarTurno codigo="7K3Q9X" />);
  return userEvent.setup();
}

describe("FinalizarTurno", () => {
  beforeEach(() => vi.resetAllMocks());

  it("dice qué falta antes de cerrar y no ofrece confirmar", async () => {
    mostrar(unaRevision({ faltantes: { cargo: "Falta cobrar S/ 45.00 por material perdido o roto." } }));

    expect(await screen.findByText("Falta cobrar S/ 45.00 por material perdido o roto.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirmar finalización" })).not.toBeInTheDocument();
  });

  it("cierra con la hora de la confirmación y lo dice", async () => {
    const usuario = mostrar();
    vi.mocked(confirmarCierre).mockResolvedValue({ tipo: "aceptado", cuerpo: { finReal: "2026-12-06T00:41:00.000Z", finalizadaEn: "2026-12-06T00:41:00.000Z" } });

    await usuario.click(await screen.findByRole("button", { name: "Confirmar finalización" }));

    expect(confirmarCierre).toHaveBeenCalledWith("7K3Q9X", undefined);
    expect(await screen.findByRole("status")).toHaveTextContent("Reserva 7K3Q9X · Hora real de término 19:41.");
  });

  it("pasado el fin deja indicar la hora real en Lima", async () => {
    const usuario = mostrar(unaRevision({ puedeEditarHora: true, ahora: "2026-12-06T01:20:00.000Z" }));
    vi.mocked(confirmarCierre).mockResolvedValue({ tipo: "aceptado", cuerpo: { finReal: "2026-12-06T01:05:00.000Z", finalizadaEn: "2026-12-06T01:20:00.000Z" } });

    await usuario.click(await screen.findByRole("checkbox", { name: "Indicar otra hora real de término" }));
    expect(screen.getByLabelText("Fecha real de término")).toHaveValue("05/12/2026");
    await usuario.click(screen.getByRole("spinbutton", { name: "Horas de Hora real de término" }));
    await usuario.keyboard("2005");
    await usuario.click(screen.getByRole("button", { name: "Confirmar finalización" }));

    expect(confirmarCierre).toHaveBeenCalledWith("7K3Q9X", "2026-12-05T20:05:00-05:00");
  });

  it("si el server no cierra, dice por qué", async () => {
    const usuario = mostrar();
    vi.mocked(confirmarCierre).mockResolvedValue({ tipo: "rechazado", estado: 409, mensaje: "La reserva ya se finalizó.", errores: {} });

    await usuario.click(await screen.findByRole("button", { name: "Confirmar finalización" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("La reserva ya se finalizó.");
  });
});
