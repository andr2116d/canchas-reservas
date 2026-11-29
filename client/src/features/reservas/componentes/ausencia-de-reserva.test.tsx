import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { consultarAusencia, corregirAusencia, type DetalleDeLaAusencia, marcarAusencia } from "../servicios/ausencia.api";
import { AusenciaDeReserva } from "./ausencia-de-reserva";

vi.mock("../servicios/ausencia.api", () => ({ consultarAusencia: vi.fn(), marcarAusencia: vi.fn(), corregirAusencia: vi.fn() }));

const TURNO = { codigo: "7K3Q9X", cancha: "Cancha 1", cliente: "Lucía Ramos Vega", fecha: "2026-11-28", desde: "19:00", hasta: "20:00", pagado: "40.00" };
const AUSENTE: DetalleDeLaAusencia = { ...TURNO, tipo: "ausente", marcadaEn: "2026-11-29T00:20:00.000Z", corregible: true };

function mostrar(detalle: DetalleDeLaAusencia) {
  vi.mocked(consultarAusencia).mockResolvedValue({ tipo: "aceptado", cuerpo: detalle });
  render(<AusenciaDeReserva codigo="7K3Q9X" />);
}

describe("AusenciaDeReserva", () => {
  beforeEach(() => vi.resetAllMocks());

  it("muestra el turno y lo pagado, y marca la ausencia avisando que no se devuelve", async () => {
    mostrar({ ...TURNO, tipo: "por-marcar" });
    vi.mocked(marcarAusencia).mockResolvedValue({ tipo: "aceptado", cuerpo: { tipo: "marcada", codigo: "7K3Q9X", marcadaEn: "2026-11-29T00:20:00.000Z" } });

    expect(await screen.findByText("Lucía Ramos Vega")).toBeInTheDocument();
    expect(screen.getByText("S/ 40.00")).toBeInTheDocument();
    expect(screen.getByText(/lo pagado no se devuelve y el saldo no se cobra/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Marcar ausente" }));

    expect(marcarAusencia).toHaveBeenCalledWith("7K3Q9X");
    expect(await screen.findByRole("heading", { name: "Ausencia registrada" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Marcada a las 19:20. Le avisamos al cliente.");
  });

  it("si otra persona ya la marcó, lo dice sin error", async () => {
    mostrar({ ...TURNO, tipo: "por-marcar" });
    vi.mocked(marcarAusencia).mockResolvedValue({ tipo: "aceptado", cuerpo: { tipo: "ya-marcada", codigo: "7K3Q9X", marcadaEn: "2026-11-29T00:18:00.000Z" } });

    await userEvent.click(await screen.findByRole("button", { name: "Marcar ausente" }));

    expect(await screen.findByRole("heading", { name: "La ausencia ya estaba registrada" })).toBeInTheDocument();
  });

  it("si el check-in ganó, muestra en qué estado quedó la reserva", async () => {
    mostrar({ ...TURNO, tipo: "por-marcar" });
    vi.mocked(marcarAusencia).mockResolvedValue({ tipo: "rechazado", estado: 409, mensaje: "La reserva está en juego. Solo se puede marcar como ausente una reserva confirmada.", errores: {} });

    await userEvent.click(await screen.findByRole("button", { name: "Marcar ausente" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("La reserva está en juego.");
  });

  it("antes de la tolerancia dice desde qué hora se puede", async () => {
    vi.mocked(consultarAusencia).mockResolvedValue({ tipo: "rechazado", estado: 409, mensaje: "Se puede marcar como ausente desde las 19:15, cuando termina la tolerancia de llegada.", errores: {} });
    render(<AusenciaDeReserva codigo="7K3Q9X" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("desde las 19:15");
    expect(screen.queryByRole("button", { name: "Marcar ausente" })).not.toBeInTheDocument();
  });

  it("recepción ve que ya está ausente, sin poder corregirla", async () => {
    mostrar({ ...AUSENTE, corregible: false });

    expect(await screen.findByText("Marcada como ausente a las 19:20.")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: /motivo/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Marcar ausente" })).not.toBeInTheDocument();
  });

  it("administración corrige con un motivo de 10 a 300 caracteres", async () => {
    mostrar(AUSENTE);
    vi.mocked(corregirAusencia).mockResolvedValue({ tipo: "aceptado", cuerpo: { tipo: "corregida", codigo: "7K3Q9X", corregidaEn: "2026-11-29T00:30:00.000Z" } });
    const motivo = await screen.findByRole("textbox", { name: /motivo de la corrección/i });

    await userEvent.type(motivo, "Corto");
    await userEvent.click(screen.getByRole("button", { name: "Corregir ausencia" }));
    expect(await screen.findByText("Escribe un motivo de 10 a 300 caracteres.")).toBeInTheDocument();
    expect(corregirAusencia).not.toHaveBeenCalled();

    await userEvent.clear(motivo);
    await userEvent.type(motivo, "  El cliente llegó y esperaba en la puerta.  ");
    await userEvent.click(screen.getByRole("button", { name: "Corregir ausencia" }));

    expect(corregirAusencia).toHaveBeenCalledWith("7K3Q9X", "El cliente llegó y esperaba en la puerta.");
    expect(await screen.findByRole("heading", { name: "Ausencia corregida" })).toBeInTheDocument();
  });

  it("muestra bajo el campo el error del motivo que devuelve el server", async () => {
    mostrar(AUSENTE);
    vi.mocked(corregirAusencia).mockResolvedValue({ tipo: "rechazado", estado: 400, mensaje: "Revisa los datos marcados.", errores: { motivo: "Escribe un motivo de 10 a 300 caracteres." } });

    await userEvent.type(await screen.findByRole("textbox", { name: /motivo/i }), "Un motivo válido.");
    await userEvent.click(screen.getByRole("button", { name: "Corregir ausencia" }));

    expect(await screen.findByText("Escribe un motivo de 10 a 300 caracteres.")).toBeInTheDocument();
  });
});
