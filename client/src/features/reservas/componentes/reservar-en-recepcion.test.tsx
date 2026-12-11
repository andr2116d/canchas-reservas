import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resumenDePrueba } from "../../../../test/features/reservas/resumen-de-prueba";
import { buscarClientes, consultarResumenDeRecepcion, reservarDesdeRecepcion } from "../servicios/recepcion.api";
import { ReservarEnRecepcion } from "./reservar-en-recepcion";

vi.mock("../servicios/recepcion.api", async (original) => {
  const real = await original<typeof import("../servicios/recepcion.api")>();
  return {
    ...real,
    buscarClientes: vi.fn(),
    consultarResumenDeRecepcion: vi.fn(),
    reservarDesdeRecepcion: vi.fn(),
  };
});

const CLIENTE = { id: 7, nombre: "Luis Pérez", tipoDocumento: "DNI", numeroDocumento: "70123456", tieneCuenta: true };
const TURNO = { canchaId: 1, fecha: "2026-11-28", desde: "18:00", turnos: 2 };

async function elegirAlCliente(usuario: ReturnType<typeof userEvent.setup>) {
  vi.mocked(buscarClientes).mockResolvedValue({ tipo: "aceptado", cuerpo: [CLIENTE] });
  await usuario.type(screen.getByLabelText(/^Número de documento/), "70123456");
  await usuario.click(screen.getByRole("button", { name: "Buscar" }));
  await usuario.click(await screen.findByRole("button", { name: /Luis Pérez/ }));
}

describe("ReservarEnRecepcion con varios turnos", () => {
  beforeEach(() => vi.resetAllMocks());
  afterEach(cleanup);

  it("muestra el desglose por turno, explica la cancelación turno por turno y envía turnos al reservar", async () => {
    const usuario = userEvent.setup();
    vi.mocked(consultarResumenDeRecepcion).mockResolvedValue({
      tipo: "aceptado",
      cuerpo: {
        ...resumenDePrueba({
          desde: "18:00",
          hasta: "20:00",
          precio: "140.00",
          adelanto: "70.00",
          turnos: [
            { desde: "18:00", hasta: "19:00", precio: "60.00", adelanto: "30.00" },
            { desde: "19:00", hasta: "20:00", precio: "80.00", adelanto: "40.00" },
          ],
        }),
      },
    });
    vi.mocked(reservarDesdeRecepcion).mockResolvedValue({
      tipo: "aceptado",
      cuerpo: { codigo: "REC2T1", estado: "CONFIRMADA", venceEn: null, ahora: "2026-11-28T20:00:00.000Z" },
    });

    render(<ReservarEnRecepcion turno={TURNO} dominioCorporativo="laprevia.pe" />);
    await elegirAlCliente(usuario);

    expect(consultarResumenDeRecepcion).toHaveBeenCalledWith(TURNO, 7, expect.any(AbortSignal));
    const detalle = await screen.findByRole("list", { name: "Detalle por turno" });
    expect(detalle).toHaveTextContent("18:00–19:00");
    expect(detalle).toHaveTextContent("19:00–20:00");
    expect(screen.getByRole("region", { name: "Si cancelas" })).toHaveTextContent(/cada turno sigue esta regla según cuánto falte para su propio inicio/i);

    await usuario.selectOptions(screen.getByLabelText(/^Método/), "EFECTIVO");
    await usuario.click(screen.getByRole("button", { name: "Confirmar reserva" }));

    expect(reservarDesdeRecepcion).toHaveBeenCalledWith(
      TURNO,
      7,
      expect.objectContaining({ precio: "140.00", adelanto: "70.00" }),
      expect.objectContaining({ monto: "70.00", metodo: "EFECTIVO" }),
    );
    expect(await screen.findByText("REC2T1")).toBeInTheDocument();
  });

  it("si una hora se ocupó y el server devuelve canchas alternas, ofrece probar en ellas", async () => {
    const usuario = userEvent.setup();
    vi.mocked(consultarResumenDeRecepcion).mockResolvedValue({
      tipo: "rechazado",
      estado: 409,
      mensaje: "El turno de las 19:00 ya no está libre. Elige otro horario u otra cancha.",
      errores: {},
      datos: { ocupados: ["19:00"], otrasCanchas: [{ id: 3, nombre: "Cancha 3" }] },
    });

    render(<ReservarEnRecepcion turno={TURNO} dominioCorporativo="laprevia.pe" />);
    await elegirAlCliente(usuario);

    expect(await screen.findByRole("alert")).toHaveTextContent("El turno de las 19:00 ya no está libre.");
    const alterna = screen.getByRole("link", { name: "Probar en Cancha 3" });
    expect(alterna).toHaveAttribute(
      "href",
      "/recepcion/disponibilidad/reservar?cancha=3&fecha=2026-11-28&desde=18%3A00&turnos=2",
    );
  });
});
