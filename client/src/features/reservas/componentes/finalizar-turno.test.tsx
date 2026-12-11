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

  it("si la reserva no está en juego lo avisa sin mostrarlo como error", async () => {
    vi.mocked(revisarCierre).mockResolvedValue({ tipo: "rechazado", estado: 409, mensaje: "La reserva está Confirmada. Solo se puede finalizar una reserva en juego.", errores: {} });
    render(<FinalizarTurno codigo="7K3Q9X" />);

    expect(await screen.findByRole("status")).toHaveTextContent("Solo se puede finalizar una reserva en juego.");
    expect(screen.getByRole("heading", { name: "Reserva 7K3Q9X" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("dice qué falta antes de cerrar y no ofrece confirmar", async () => {
    mostrar(unaRevision({ faltantes: { cargo: "Falta cobrar S/ 45.00 por material perdido o roto." } }));

    expect(await screen.findByText("Falta cobrar S/ 45.00 por material perdido o roto.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirmar finalización" })).not.toBeInTheDocument();
  });

  it("cierra con la hora de la confirmación y lo dice", async () => {
    const usuario = mostrar();
    vi.mocked(confirmarCierre).mockResolvedValue({ tipo: "aceptado", cuerpo: { finReal: "2026-12-06T00:41:00.000Z", finalizadaEn: "2026-12-06T00:41:00.000Z" } });

    await usuario.click(await screen.findByRole("button", { name: "Confirmar finalización" }));

    expect(confirmarCierre).toHaveBeenCalledWith("7K3Q9X", { finVisto: "2026-12-06T01:00:00.000Z" });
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

    expect(confirmarCierre).toHaveBeenCalledWith("7K3Q9X", { finReal: "2026-12-05T20:05:00-05:00", finVisto: "2026-12-06T01:00:00.000Z" });
  });

  it("si el server no cierra, dice por qué", async () => {
    const usuario = mostrar();
    vi.mocked(confirmarCierre).mockResolvedValue({ tipo: "rechazado", estado: 409, mensaje: "La reserva ya se finalizó.", errores: {} });

    await usuario.click(await screen.findByRole("button", { name: "Confirmar finalización" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("La reserva ya se finalizó.");
  });

  it("con turnos sin empezar ofrece marcar «Se fueron antes», detalla las horas que quedarán libres y avisa que no se devuelve ni se deshace", async () => {
    const usuario = mostrar(unaRevision({
      fin: "2026-12-06T02:00:00.000Z",
      ahora: "2026-12-05T23:40:00.000Z",
      turnos: [
        { inicio: "2026-12-05T23:00:00.000Z", fin: "2026-12-06T00:00:00.000Z", sinEmpezar: false },
        { inicio: "2026-12-06T00:00:00.000Z", fin: "2026-12-06T01:00:00.000Z", sinEmpezar: true },
        { inicio: "2026-12-06T01:00:00.000Z", fin: "2026-12-06T02:00:00.000Z", sinEmpezar: true },
      ],
      turnosPorLiberar: [
        { inicio: "2026-12-06T00:00:00.000Z", fin: "2026-12-06T01:00:00.000Z" },
        { inicio: "2026-12-06T01:00:00.000Z", fin: "2026-12-06T02:00:00.000Z" },
      ],
    }));
    vi.mocked(confirmarCierre).mockResolvedValue({
      tipo: "aceptado",
      cuerpo: {
        finReal: "2026-12-05T23:41:00.000Z",
        finalizadaEn: "2026-12-05T23:41:00.000Z",
        turnosLiberados: [
          { inicio: "2026-12-06T00:00:00.000Z", fin: "2026-12-06T01:00:00.000Z" },
          { inicio: "2026-12-06T01:00:00.000Z", fin: "2026-12-06T02:00:00.000Z" },
        ],
      },
    });

    await usuario.click(await screen.findByRole("checkbox", { name: /Se fueron antes/i }));
    expect(screen.getByText("Quedarán libres para otros jugadores: 19:00 – 20:00 y 20:00 – 21:00.")).toBeInTheDocument();
    expect(screen.getByText(/No se devuelve dinero/i)).toBeInTheDocument();
    expect(screen.getByText(/no se puede deshacer/i)).toBeInTheDocument();

    await usuario.click(screen.getByRole("button", { name: "Confirmar que se fueron antes" }));

    expect(confirmarCierre).toHaveBeenCalledWith("7K3Q9X", {
      liberarTurnos: true,
      liberarDesde: "2026-12-06T00:00:00.000Z",
      finVisto: "2026-12-06T02:00:00.000Z",
    });
    expect(await screen.findByRole("status")).toHaveTextContent(/Quedaron libres.*19:00 – 20:00 y 20:00 – 21:00/i);
  });

  it("si todas las horas ya empezaron no muestra la opción de liberar", async () => {
    mostrar(unaRevision({
      turnos: [{ inicio: "2026-12-06T00:00:00.000Z", fin: "2026-12-06T01:00:00.000Z", sinEmpezar: false }],
      turnosPorLiberar: [],
    }));

    await screen.findByRole("button", { name: "Confirmar finalización" });
    expect(screen.queryByRole("checkbox", { name: /Se fueron antes/i })).not.toBeInTheDocument();
  });
});
