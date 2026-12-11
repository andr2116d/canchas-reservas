import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { confirmarRecorte, preverRecorte, type PrevisionDeRecorte } from "../servicios/recorte.api";
import { QuitarTurnos } from "./quitar-turnos";

vi.mock("../servicios/recorte.api", () => ({ preverRecorte: vi.fn(), confirmarRecorte: vi.fn() }));
vi.mock("../servicios/identidad-del-cliente.api", () => ({ consultarIdentidad: vi.fn(), validarIdentidad: vi.fn() }));

function unaPrevision(cambios: Partial<PrevisionDeRecorte> = {}): PrevisionDeRecorte {
  return {
    cantidad: 2,
    maximoQuitable: 3,
    precioAnterior: "320.00",
    precioNuevo: "160.00",
    adelantoAnterior: "160.00",
    adelantoNuevo: "80.00",
    pagadoAntes: "160.00",
    retenido: "80.00",
    aDevolver: "0.00",
    aCobrarAhora: "0.00",
    saldoRestante: "80.00",
    formas: [],
    aSusMedios: null,
    turnosRestantes: [
      { inicio: "2026-12-15T23:00:00.000Z", fin: "2026-12-16T00:00:00.000Z", precio: "80.00", adelanto: "40.00", sinEmpezar: true },
      { inicio: "2026-12-16T00:00:00.000Z", fin: "2026-12-16T01:00:00.000Z", precio: "80.00", adelanto: "40.00", sinEmpezar: true },
    ],
    turnosQuitados: [
      { inicio: "2026-12-16T01:00:00.000Z", fin: "2026-12-16T02:00:00.000Z", precio: "80.00", adelanto: "40.00", minutosDeAnticipacion: 120, desdeHoras: 0, porcentaje: 0, anticipo: "40.00", devolucion: "0.00", retenido: "40.00" },
      { inicio: "2026-12-16T02:00:00.000Z", fin: "2026-12-16T03:00:00.000Z", precio: "80.00", adelanto: "40.00", minutosDeAnticipacion: 180, desdeHoras: 0, porcentaje: 0, anticipo: "40.00", devolucion: "0.00", retenido: "40.00" },
    ],
    reserva: {
      codigo: "7K3Q9X",
      estado: "CONFIRMADA",
      titular: { id: 10, identidadValidada: true },
      cliente: "Ana Pérez",
      cancha: "Cancha 1",
      fecha: "2026-12-15",
      desde: "18:00",
      hasta: "22:00",
    },
    ...cambios,
  };
}

describe("QuitarTurnos", () => {
  beforeEach(() => vi.resetAllMocks());

  it("muestra los turnos que se quedan y los que se liberan, deja cambiar la cantidad y confirma sin cobro obligatorio", async () => {
    const usuario = userEvent.setup();
    vi.mocked(preverRecorte).mockResolvedValue({ tipo: "prevista", prevision: unaPrevision() });
    vi.mocked(confirmarRecorte).mockResolvedValue({
      tipo: "recortada",
      resultado: {
        recorteId: 4,
        codigo: "7K3Q9X",
        finNuevo: "20:00",
        precioNuevo: "160.00",
        retenido: "80.00",
        devolucionEnDinero: "0.00",
        devolucionEnCredito: "0.00",
        devolucionPorLaPasarela: "0.00",
        devolucionAlCredito: "0.00",
        entregadoEnElActo: false,
        cobradoEnElActo: "0.00",
      },
    });

    render(<QuitarTurnos codigo="7K3Q9X" rutaDeVuelta="/recepcion" />);

    expect(await screen.findByText(/Ana Pérez/)).toBeInTheDocument();
    expect(screen.getByText(/Saldo para el check-in/)).toBeInTheDocument();

    await usuario.click(screen.getByRole("button", { name: /Quitar 3 turnos/i }));
    expect(preverRecorte).toHaveBeenCalledWith("7K3Q9X", 3, expect.any(AbortSignal));

    await usuario.click(screen.getByRole("button", { name: /Confirmar y liberar/i }));
    expect(confirmarRecorte).toHaveBeenCalledWith("7K3Q9X", {
      cantidad: 2,
      totalADevolver: "0.00",
      retenido: "80.00",
    });
    expect(await screen.findByRole("heading", { name: "Turnos quitados" })).toBeInTheDocument();
  });

  it("cuando hay devolución en dinero permite elegir entregar en el acto con el método elegido", async () => {
    const usuario = userEvent.setup();
    vi.mocked(preverRecorte).mockResolvedValue({
      tipo: "prevista",
      prevision: unaPrevision({
        pagadoAntes: "320.00",
        aDevolver: "80.00",
        saldoRestante: "0.00",
        formas: ["DINERO", "CREDITO"],
      }),
    });
    vi.mocked(confirmarRecorte).mockResolvedValue({
      tipo: "recortada",
      resultado: {
        recorteId: 5,
        codigo: "7K3Q9X",
        finNuevo: "20:00",
        precioNuevo: "160.00",
        retenido: "80.00",
        devolucionEnDinero: "80.00",
        devolucionEnCredito: "0.00",
        devolucionPorLaPasarela: "0.00",
        devolucionAlCredito: "0.00",
        entregadoEnElActo: true,
        cobradoEnElActo: "0.00",
      },
    });

    render(<QuitarTurnos codigo="7K3Q9X" rutaDeVuelta="/recepcion" />);

    await usuario.click(await screen.findByRole("radio", { name: /^En recepción/i }));
    await usuario.click(screen.getByRole("radio", { name: /Entregar ahora en recepción/i }));
    await usuario.click(screen.getByRole("button", { name: /Confirmar y liberar/i }));

    expect(confirmarRecorte).toHaveBeenCalledWith("7K3Q9X", expect.objectContaining({
      cantidad: 2,
      totalADevolver: "80.00",
      retenido: "80.00",
      forma: "DINERO",
      entregaEnElActo: { metodo: "EFECTIVO" },
    }));
    expect(await screen.findByText(/Devolución entregada en el acto/)).toBeInTheDocument();
  });

  it("con tarjeta no ofrece todo en recepción, pero lo pagado con QR se entrega ahí sin preguntar", async () => {
    const usuario = userEvent.setup();
    vi.mocked(preverRecorte).mockResolvedValue({
      tipo: "prevista",
      prevision: unaPrevision({
        pagadoAntes: "320.00",
        aDevolver: "80.00",
        saldoRestante: "0.00",
        formas: ["A_SUS_MEDIOS"],
        aSusMedios: [
          { medio: "TARJETA", monto: "50.00", vuelveSolo: true },
          { medio: "BILLETERA", monto: "30.00", vuelveSolo: false },
        ],
      }),
    });
    vi.mocked(confirmarRecorte).mockResolvedValue({ tipo: "error", mensaje: "Sin respuesta" });

    render(<QuitarTurnos codigo="7K3Q9X" rutaDeVuelta="/recepcion" />);

    await usuario.click(await screen.findByRole("radio", { name: /Entregar ahora en recepción/i }));
    expect(screen.queryByRole("radio", { name: /^En recepción/i })).not.toBeInTheDocument();
    await usuario.click(screen.getByRole("button", { name: /Confirmar y liberar/i }));

    expect(confirmarRecorte).toHaveBeenCalledWith("7K3Q9X", expect.objectContaining({
      forma: "A_SUS_MEDIOS",
      restoEn: "DINERO",
      entregaEnElActo: { metodo: "EFECTIVO" },
    }));
  });
});
