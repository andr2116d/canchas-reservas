import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { miReservaDePrueba } from "../../../../test/features/reservas/mi-reserva-de-prueba";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import { vistaDelPagoDePrueba } from "../../../../test/features/reservas/vista-del-pago-de-prueba";
import { consultarPago } from "../servicios/pago.api";
import { ReservaSeparada } from "./reserva-separada";

vi.mock("../servicios/pago.api", async (original) => ({ ...(await original()), consultarPago: vi.fn(), pagarReserva: vi.fn(), verificarQr: vi.fn() }));

describe("ReservaSeparada", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(consultarPago).mockResolvedValue({ tipo: "vista", vista: vistaDelPagoDePrueba() });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("muestra el código, cuánto queda guardado el turno, qué pasa al vencer y cómo pagar", async () => {
    render(<ReservaSeparada reserva={miReservaDePrueba()} />, { wrapper: ProveedorDeAvisos });

    expect(screen.getByRole("heading", { name: "Turno separado" })).toBeInTheDocument();
    expect(screen.getByText("7K3Q9X")).toBeInTheDocument();
    expect(screen.getByRole("timer", { name: "Tiempo que queda" })).toHaveTextContent("15:00");
    expect(screen.getByText(/antes de las 10:15, el turno se libera solo y lo que hayas pagado se devuelve/)).toBeInTheDocument();
    await act(async () => {});
    expect(screen.getByRole("button", { name: "Simular pago aprobado de S/ 40.00" })).toBeEnabled();
  });

  it("muestra los montos y el material que tendrán listo", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba()} />, { wrapper: ProveedorDeAvisos });

    const montos = screen.getByRole("region", { name: "Lo que pagas" });
    expect(montos).toHaveTextContent("Precio final, con IGVS/ 80.00");
    expect(montos).toHaveTextContent("Falta pagarS/ 80.00");
    expect(montos).toHaveTextContent("Te tendrán listo: Balón.");
    expect(montos).toHaveTextContent("Este detalle no es un comprobante de pago.");
  });

  it("al terminar el tiempo dice que venció y ofrece reservar otro turno", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba({ venceEn: "2026-11-27T15:00:02.000Z" })} />, { wrapper: ProveedorDeAvisos });

    act(() => vi.advanceTimersByTime(3000));

    expect(screen.getByRole("heading", { name: "La reserva venció" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Reservar otro turno" })).toHaveAttribute("href", "/reservar");
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
  });

  it("al vencer con el adelanto ya pagado no la da por vencida", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba({ venceEn: "2026-11-27T15:00:02.000Z", pagado: "40.00" })} />, { wrapper: ProveedorDeAvisos });

    act(() => vi.advanceTimersByTime(3000));

    expect(screen.queryByRole("heading", { name: "La reserva venció" })).not.toBeInTheDocument();
    expect(screen.getByText(/Tu adelanto está pagado: confirmamos tu reserva en un momento/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Simular pago/ })).not.toBeInTheDocument();
  });

  it("una reserva que expiró con una parte pagada dice que esa parte se devuelve", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "EXPIRADA", pagado: "15.00" })} />, { wrapper: ProveedorDeAvisos });

    expect(screen.getByText(/lo que pagaste \(S\/ 15.00\) se devuelve a tu tarjeta o Yape/)).toBeInTheDocument();
  });

  it("una reserva que ya expiró lo dice sin contar nada", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "EXPIRADA" })} />, { wrapper: ProveedorDeAvisos });

    expect(screen.getByRole("heading", { name: "La reserva venció" })).toBeInTheDocument();
  });

  it("una reserva ausente dice cuánto se retuvo, cuánto le corresponde devolver y ofrece el Libro de Reclamaciones", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "AUSENTE", venceEn: null, acciones: [], ausencia: { retenido: "40.00", porDevolver: "40.00" } })} />, { wrapper: ProveedorDeAvisos });

    expect(screen.getByRole("heading", { name: "Marcamos tu reserva como ausente" })).toBeInTheDocument();
    expect(screen.getByText("No te presentaste a este turno: se retuvo el adelanto de S/ 40.00 y no se cobra nada más.")).toBeInTheDocument();
    expect(screen.getByText("Pagaste S/ 40.00 más que el adelanto: te corresponde su devolución, que gestiona administración.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Libro de Reclamaciones/ })).toHaveAttribute("href", "/libro-de-reclamaciones");
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
  });

  it("una ausencia que pagó solo el adelanto no menciona devoluciones", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "AUSENTE", venceEn: null, acciones: [], ausencia: { retenido: "40.00", porDevolver: "0.00" } })} />, { wrapper: ProveedorDeAvisos });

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

    render(<ReservaSeparada reserva={pagada} />, { wrapper: ProveedorDeAvisos });

    const montos = screen.getByRole("region", { name: "Lo que pagas" });
    expect(montos).toHaveTextContent("Pagaste el adelanto con Yape · vie 27 nov, 10:07S/ 40.00");
    expect(montos).toHaveTextContent("Falta pagarS/ 40.00");
  });

  it("una reserva sin saldo dice que está pagada", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "CONFIRMADA", venceEn: null, pagado: "80.00", saldo: "0.00" })} />, { wrapper: ProveedorDeAvisos });

    expect(screen.getByRole("region", { name: "Lo que pagas" })).toHaveTextContent("Falta pagarPagada");
  });

  it("muestra el cargo por material perdido o roto y si falta pagarlo", () => {
    const cargo = { total: "35.00", estado: "POR_PAGAR" as const, materiales: [{ nombre: "Balón", unidades: 1, precioPorUnidad: "35.00", subtotal: "35.00" }] };

    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "FINALIZADA", venceEn: null, acciones: [], cargoPorMaterial: cargo })} />, { wrapper: ProveedorDeAvisos });

    const material = screen.getByRole("region", { name: "Material perdido o roto" });
    expect(material).toHaveTextContent("1 × Balón (S/ 35.00 c/u)S/ 35.00");
    expect(material).toHaveTextContent("TotalS/ 35.00");
    expect(material).toHaveTextContent("Se paga en el local.");
  });

  it("un cargo por material no aceptado ofrece el Libro de Reclamaciones", () => {
    const cargo = { total: "35.00", estado: "NO_ACEPTADO" as const, materiales: [] };

    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "FINALIZADA", venceEn: null, acciones: [], cargoPorMaterial: cargo })} />, { wrapper: ProveedorDeAvisos });

    const material = screen.getByRole("region", { name: "Material perdido o roto" });
    expect(material).toHaveTextContent("No lo aceptaste en el local.");
    expect(within(material).getByRole("link", { name: /Libro de Reclamaciones/ })).toHaveAttribute("href", "/libro-de-reclamaciones");
  });

  it("una pendiente creada por recepción no muestra el pago en línea ni cuenta regresiva", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba({ venceEn: null, acciones: ["CANCELAR"] })} />, { wrapper: ProveedorDeAvisos });

    expect(screen.queryByRole("button", { name: /Pagar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
  });

  it("sin regla que rija ya no muestra «Si cancelas»", () => {
    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "FINALIZADA", venceEn: null, acciones: [], plazos: [] })} />, { wrapper: ProveedorDeAvisos });

    expect(screen.queryByRole("region", { name: "Si cancelas" })).not.toBeInTheDocument();
  });

  it("ofrece cancelar solo si el server lo permite", () => {
    const { rerender } = render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "CONFIRMADA", venceEn: null, acciones: ["CANCELAR"] })} />, { wrapper: ProveedorDeAvisos });
    expect(screen.getByRole("button", { name: "Cancelar reserva" })).toBeInTheDocument();

    rerender(<ReservaSeparada reserva={miReservaDePrueba({ estado: "EN_JUEGO", venceEn: null, acciones: [] })} />);
    expect(screen.queryByRole("button", { name: "Cancelar reserva" })).not.toBeInTheDocument();
  });

  it("en juego pasado el fin del turno dice que falta que recepción la cierre", () => {
    const enJuego = { estado: "EN_JUEGO" as const, venceEn: null, acciones: [], proximoCambio: null };
    const { rerender } = render(<ReservaSeparada reserva={miReservaDePrueba({ ...enJuego, ahora: "2026-11-29T00:30:00.000Z" })} />, { wrapper: ProveedorDeAvisos });
    expect(screen.getByRole("heading", { name: "En juego" })).toBeInTheDocument();

    rerender(<ReservaSeparada reserva={miReservaDePrueba({ ...enJuego, ahora: "2026-11-29T14:00:00.000Z" })} />);
    expect(screen.getByRole("heading", { name: "Por cerrar en recepción" })).toBeInTheDocument();
  });

  it("una cancelada muestra la compensación pendiente, su forma y su importe", () => {
    const cancelada = miReservaDePrueba({
      estado: "CANCELADA",
      venceEn: null,
      acciones: [],
      plazos: [],
      saldo: null,
      cancelacion: { canceladaEn: "2026-11-27T15:08:00.000Z", retenido: "0.00", devueltoASusMedios: "0.00", devueltoAlCredito: "0.00", compensacion: { forma: "CREDITO", importe: "40.00", entregado: "0.00", pendiente: "40.00", estado: "PENDIENTE" } },
    });

    render(<ReservaSeparada reserva={cancelada} />, { wrapper: ProveedorDeAvisos });

    expect(screen.getByRole("heading", { name: "Reserva cancelada" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Lo que pagas" })).not.toHaveTextContent("Falta pagar");
    expect(screen.getByText("Cancelada el vie 27 nov, 10:08.")).toBeInTheDocument();
    expect(screen.getByText("Crédito para otra reserva: S/ 40.00 · Pendiente: lo habilita recepción.")).toBeInTheDocument();
  });

  it("una cancelada sin nada que devolver lo dice, y una con dinero dice quién lo entrega", () => {
    const sinNada = { canceladaEn: "2026-11-27T15:08:00.000Z", retenido: "40.00", devueltoASusMedios: "0.00", devueltoAlCredito: "0.00", compensacion: null };
    const { rerender } = render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "CANCELADA", venceEn: null, acciones: [], cancelacion: sinNada })} />, { wrapper: ProveedorDeAvisos });
    expect(screen.getByText("No hay nada que devolver: se retuvo el adelanto de S/ 40.00.")).toBeInTheDocument();

    const enDinero = { ...sinNada, retenido: "0.00", compensacion: { forma: "DINERO" as const, importe: "40.00", entregado: "0.00", pendiente: "40.00", estado: "PENDIENTE" as const } };
    rerender(<ReservaSeparada reserva={miReservaDePrueba({ estado: "CANCELADA", venceEn: null, acciones: [], cancelacion: enDinero })} />);
    expect(screen.getByText("Devolución en dinero: S/ 40.00 · Pendiente: la entrega recepción.")).toBeInTheDocument();
  });

  it("una cancelada con devolución a los medios dice cuánto vuelve a la tarjeta o al Yape y lo que atiende recepción", () => {
    const cancelacion = {
      canceladaEn: "2026-11-27T15:08:00.000Z",
      retenido: "0.00",
      devueltoASusMedios: "30.00", devueltoAlCredito: "0.00",
      compensacion: { forma: "CREDITO" as const, importe: "10.00", entregado: "0.00", pendiente: "10.00", estado: "PENDIENTE" as const },
    };

    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "CANCELADA", venceEn: null, acciones: [], saldo: null, cancelacion })} />, { wrapper: ProveedorDeAvisos });

    expect(screen.getByText("Vuelve a tu tarjeta o Yape: S/ 30.00. Cuánto tarda en verse depende de tu banco.")).toBeInTheDocument();
    expect(screen.getByText("Crédito para otra reserva: S/ 10.00 · Pendiente: lo habilita recepción.")).toBeInTheDocument();
  });

  it("una cancelada pagada con crédito dice que volvió a su crédito, sin pasar por recepción", () => {
    const cancelacion = { canceladaEn: "2026-11-27T15:08:00.000Z", retenido: "0.00", devueltoASusMedios: "30.00", devueltoAlCredito: "10.00", compensacion: null };

    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "CANCELADA", venceEn: null, acciones: [], saldo: null, cancelacion })} />, { wrapper: ProveedorDeAvisos });

    expect(screen.getByText("Volvió a tu crédito: S/ 10.00. Úsalo al pagar tu próxima reserva.")).toBeInTheDocument();
    expect(screen.queryByText(/nada que devolver/)).not.toBeInTheDocument();
  });

  it("si todo vuelve a la tarjeta o al Yape, no dice que no hay nada que devolver", () => {
    const cancelacion = { canceladaEn: "2026-11-27T15:08:00.000Z", retenido: "0.00", devueltoASusMedios: "40.00", devueltoAlCredito: "0.00", compensacion: null };

    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "CANCELADA", venceEn: null, acciones: [], saldo: null, cancelacion })} />, { wrapper: ProveedorDeAvisos });

    expect(screen.queryByText(/nada que devolver/)).not.toBeInTheDocument();
  });

  it.each([
    [{ forma: "DINERO", entregado: "15.00", pendiente: "25.00", estado: "PARCIAL" }, "Devolución en dinero: S/ 40.00 · Entregado S/ 15.00; falta S/ 25.00."],
    [{ forma: "DINERO", entregado: "40.00", pendiente: "0.00", estado: "ENTREGADA" }, "Devolución en dinero: S/ 40.00 · Entregada."],
    [{ forma: "CREDITO", entregado: "0.00", pendiente: "40.00", estado: "HABILITADO" }, "Crédito para otra reserva: S/ 40.00 · Habilitado: úsalo al pagar tu próxima reserva."],
  ] as const)("una compensación %o se ve así", (avance, texto) => {
    const cancelacion = { canceladaEn: "2026-11-27T15:08:00.000Z", retenido: "0.00", devueltoASusMedios: "0.00", devueltoAlCredito: "0.00", compensacion: { ...avance, importe: "40.00" } };

    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "CANCELADA", venceEn: null, acciones: [], saldo: null, cancelacion })} />, { wrapper: ProveedorDeAvisos });

    expect(screen.getByText(texto)).toBeInTheDocument();
  });

  it("mientras el pago empezado aquí está en curso, el formulario sigue en su lugar con lo escrito", async () => {
    const separada = miReservaDePrueba();
    const { rerender } = render(<ReservaSeparada reserva={separada} />, { wrapper: ProveedorDeAvisos });
    await act(async () => {});
    const casilla = screen.getByRole("checkbox", { name: /Acepto la regla de cancelación/ });

    rerender(<ReservaSeparada reserva={{ ...separada, estado: "PENDIENTE_DE_VALIDACION", acciones: [] }} />);

    expect(screen.getByRole("checkbox", { name: /Acepto la regla de cancelación/ })).toBe(casilla);
  });

  it("si al abrirla ya había un pago por validar, no ofrece pagar otra vez", async () => {
    vi.mocked(consultarPago).mockResolvedValue({ tipo: "vista", vista: vistaDelPagoDePrueba({ estado: "PENDIENTE_DE_VALIDACION" }) });
    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "PENDIENTE_DE_VALIDACION", acciones: [] })} />, { wrapper: ProveedorDeAvisos });
    await act(async () => {});

    expect(screen.getByRole("heading", { name: "Pago por validar" })).toBeInTheDocument();
    expect(screen.getByText(/Hay un pago en curso: espera su resultado/)).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /Acepto la regla de cancelación/ })).not.toBeInTheDocument();
  });

  it("si al abrirla hay un QR esperando, lo muestra para escanearlo", async () => {
    vi.mocked(consultarPago).mockResolvedValue({
      tipo: "vista",
      vista: vistaDelPagoDePrueba({ estado: "PENDIENTE_DE_VALIDACION", qrEnCurso: { monto: "40.00", venceEn: "2026-11-27T15:15:00.000Z" } }),
    });
    render(<ReservaSeparada reserva={miReservaDePrueba({ estado: "PENDIENTE_DE_VALIDACION", acciones: [] })} />, { wrapper: ProveedorDeAvisos });

    await act(async () => {});

    expect(screen.getByRole("img", { name: "QR para pagar S/ 40.00" })).toHaveAttribute("src", "/api/reservas/7K3Q9X/pago/qr?vez=0");
  });

  it("con varios turnos muestra el desglose hora por hora en el detalle y marca si alguno fue liberado", () => {
    const turnos = [
      { desde: "19:00", hasta: "20:00", precio: "80.00", adelanto: "40.00" },
      { desde: "20:00", hasta: "21:00", precio: "80.00", adelanto: "40.00", liberado: true as const },
    ];
    const { rerender } = render(
      <ReservaSeparada reserva={miReservaDePrueba({ estado: "CONFIRMADA", venceEn: null, acciones: [], desde: "19:00", hasta: "21:00", turnos })} />,
      { wrapper: ProveedorDeAvisos },
    );

    const lista = screen.getByRole("list", { name: "Detalle por turno" });
    expect(lista).toHaveTextContent("19:00–20:00");
    expect(lista).toHaveTextContent("20:00–21:00");
    expect(lista).toHaveTextContent("Liberado");

    rerender(
      <ReservaSeparada reserva={miReservaDePrueba({ estado: "FINALIZADA", venceEn: null, acciones: [], desde: "19:00", hasta: "21:00", turnos })} />,
    );
    expect(screen.getByRole("list", { name: "Detalle por turno" })).toHaveTextContent("Liberado");
  });
});
