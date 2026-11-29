import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { miReservaDePrueba } from "../../../../test/features/reservas/mi-reserva-de-prueba";
import { ReservaSeparada } from "./reserva-separada";

describe("ReservaSeparada", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("muestra el código, cuánto queda guardado el turno y qué pasa al vencer", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba()} />);

    expect(screen.getByRole("heading", { name: "Turno separado" })).toBeInTheDocument();
    expect(screen.getByText("7K3Q9X")).toBeInTheDocument();
    expect(screen.getByRole("timer", { name: "Tiempo que queda" })).toHaveTextContent("15:00");
    expect(screen.getByText(/antes de las 10:15, el turno se libera solo y no se cobra nada/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pagar S/ 40.00 de adelanto" })).toBeDisabled();
  });

  it("muestra los montos y el material que tendrán listo", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba()} />);

    const montos = screen.getByRole("region", { name: "Lo que pagas" });
    expect(montos).toHaveTextContent("Precio final, con IGVS/ 80.00");
    expect(montos).toHaveTextContent("Falta pagarS/ 80.00");
    expect(montos).toHaveTextContent("Te tendrán listo: Balón.");
    expect(montos).toHaveTextContent("Este detalle no es un comprobante de pago.");
  });

  it("al terminar el tiempo dice que venció y ofrece reservar otro turno", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba({ venceEn: "2026-11-27T15:00:02.000Z" })} />);

    act(() => vi.advanceTimersByTime(3000));

    expect(screen.getByRole("heading", { name: "La reserva venció" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Reservar otro turno" })).toHaveAttribute("href", "/inicio/reservar");
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
  });

  it("una reserva que ya expiró lo dice sin contar nada", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "EXPIRADA" })} />);

    expect(screen.getByRole("heading", { name: "La reserva venció" })).toBeInTheDocument();
  });

  it("una reserva ausente dice cuánto se retuvo, cuánto le corresponde devolver y ofrece el Libro de Reclamaciones", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "AUSENTE", venceEn: null, acciones: [], ausencia: { retenido: "40.00", porDevolver: "40.00" } })} />);

    expect(screen.getByRole("heading", { name: "Marcamos tu reserva como ausente" })).toBeInTheDocument();
    expect(screen.getByText("No te presentaste a este turno: se retuvo el adelanto de S/ 40.00 y no se cobra nada más.")).toBeInTheDocument();
    expect(screen.getByText("Pagaste S/ 40.00 más que el adelanto: te corresponde su devolución, que gestiona administración.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Libro de Reclamaciones/ })).toHaveAttribute("href", "/libro-de-reclamaciones");
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
  });

  it("una ausencia que pagó solo el adelanto no menciona devoluciones", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "AUSENTE", venceEn: null, acciones: [], ausencia: { retenido: "40.00", porDevolver: "0.00" } })} />);

    expect(screen.queryByText(/te corresponde su devolución/)).not.toBeInTheDocument();
  });

  it("muestra cada pago con su método y fecha, y lo que falta pagar", () => {
    const pagada = miReservaDePrueba({
      estado: "CONFIRMADA",
      venceEn: null,
      acciones: ["CANCELAR"],
      pagos: [{ concepto: "ADELANTO", monto: "40.00", metodo: "YAPE", fecha: "2026-11-27T15:07:00.000Z" }],
      pagado: "40.00",
      saldo: "40.00",
    });

    render(<ReservaSeparada reserva={pagada} />);

    const montos = screen.getByRole("region", { name: "Lo que pagas" });
    expect(montos).toHaveTextContent("Pagaste el adelanto con Yape · vie 27 nov, 10:07S/ 40.00");
    expect(montos).toHaveTextContent("Falta pagarS/ 40.00");
  });

  it("una reserva sin saldo dice que está pagada", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "CONFIRMADA", venceEn: null, pagado: "80.00", saldo: "0.00" })} />);

    expect(screen.getByRole("region", { name: "Lo que pagas" })).toHaveTextContent("Falta pagarPagada");
  });

  it("muestra el cargo por material perdido o roto y si falta pagarlo", () => {
    const cargo = { total: "35.00", estado: "POR_PAGAR" as const, materiales: [{ nombre: "Balón", unidades: 1, precioPorUnidad: "35.00", subtotal: "35.00" }] };

    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "FINALIZADA", venceEn: null, acciones: [], cargoPorMaterial: cargo })} />);

    const material = screen.getByRole("region", { name: "Material perdido o roto" });
    expect(material).toHaveTextContent("1 × Balón (S/ 35.00 c/u)S/ 35.00");
    expect(material).toHaveTextContent("TotalS/ 35.00");
    expect(material).toHaveTextContent("Se paga en el local.");
  });

  it("un cargo por material no aceptado ofrece el Libro de Reclamaciones", () => {
    const cargo = { total: "35.00", estado: "NO_ACEPTADO" as const, materiales: [] };

    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "FINALIZADA", venceEn: null, acciones: [], cargoPorMaterial: cargo })} />);

    const material = screen.getByRole("region", { name: "Material perdido o roto" });
    expect(material).toHaveTextContent("No lo aceptaste en el local.");
    expect(within(material).getByRole("link", { name: /Libro de Reclamaciones/ })).toHaveAttribute("href", "/libro-de-reclamaciones");
  });

  it("una pendiente creada por recepción no muestra el pago en línea ni cuenta regresiva", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba({ venceEn: null, acciones: ["CANCELAR"] })} />);

    expect(screen.queryByRole("button", { name: /Pagar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
  });

  it("sin regla que rija ya no muestra «Si cancelas»", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "FINALIZADA", venceEn: null, acciones: [], plazos: [] })} />);

    expect(screen.queryByRole("region", { name: "Si cancelas" })).not.toBeInTheDocument();
  });

  it("cancelar todavía no se ofrece: llega con su propia historia", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "CONFIRMADA", venceEn: null, acciones: ["CANCELAR"] })} />);

    expect(screen.queryByRole("button", { name: /Cancelar/ })).not.toBeInTheDocument();
  });
});
