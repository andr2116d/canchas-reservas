import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { misReservasDePrueba, unaReservaEnMiLista } from "../../../../test/features/reservas/mis-reservas-de-prueba";
import { escucharAvisos } from "@/compartido/avisos/canal-de-avisos";
import type { MisReservas } from "../servicios/reservas";
import { consultarMiCredito, consultarMisReservas } from "../servicios/mis-reservas.api";
import { MiPrevia } from "./mi-previa";

vi.mock("next/image", () => ({ default: () => null }));
vi.mock("@/compartido/avisos/canal-de-avisos", () => ({ escucharAvisos: vi.fn() }));
vi.mock("../servicios/mis-reservas.api", async (original) => ({
  ...(await original<typeof import("../servicios/mis-reservas.api")>()),
  consultarMisReservas: vi.fn(),
  consultarMiCredito: vi.fn(),
}));

function mostrar(reservas: MisReservas) {
  vi.mocked(consultarMisReservas).mockResolvedValue({ tipo: "consultado", valor: reservas });
  render(<MiPrevia />);
}

const proximo = () => screen.findByRole("region", { name: /Tu próximo partido/ });

describe("MiPrevia", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(escucharAvisos).mockReturnValue(() => undefined);
    vi.mocked(consultarMiCredito).mockResolvedValue(undefined);
  });

  it("muestra el próximo partido en grande con su cancha, su hora y lo que falta pagar", async () => {
    mostrar(misReservasDePrueba());

    const tarjeta = await proximo();
    expect(tarjeta).toHaveTextContent("19:00");
    expect(tarjeta).toHaveTextContent("Cancha 1 · Fútbol 5 · hasta las 20:00");
    expect(tarjeta).toHaveTextContent("Confirmada · falta pagar S/ 40.00 en el local");
    expect(screen.getByRole("link", { name: "Ver mi reserva" })).toHaveAttribute("href", "/inicio/mis-reservas/7K3Q9X");
  });

  it("una reserva sin pagar lleva a pagar el adelanto antes de que venza", async () => {
    mostrar(misReservasDePrueba({ proximas: [unaReservaEnMiLista({ estado: "PENDIENTE_DE_PAGO", saldo: "80.00" })] }));

    expect(await proximo()).toHaveTextContent("Separada sin pagar: si no pagas a tiempo, el turno se libera.");
    expect(screen.getByRole("link", { name: "Pagar ahora" })).toHaveAttribute("href", "/inicio/mis-reservas/7K3Q9X");
  });

  it("con más partidos por jugar, dice cuántos y lleva a verlos", async () => {
    mostrar(misReservasDePrueba({ proximas: [unaReservaEnMiLista(), unaReservaEnMiLista({ codigo: "B" }), unaReservaEnMiLista({ codigo: "C" })] }));

    await proximo();
    expect(screen.getByRole("link", { name: "Y 2 partidos más por jugar" })).toHaveAttribute("href", "/inicio/mis-reservas");
  });

  it("sin partidos por jugar invita a reservar y propone lo mismo del último partido", async () => {
    mostrar(misReservasDePrueba({ proximas: [] }));

    expect(await screen.findByText("No tienes partidos por jugar.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Reservar un turno" })).toHaveAttribute("href", "/reservar");
    const repetir = screen.getByRole("link", { name: /Reservar el próximo viernes a las 19:00/ });
    expect(repetir.getAttribute("href")).toMatch(/^\/reservar\?fecha=2026-12-04&tipo=FUTBOL_5&desde=19%3A00$/);
  });

  it("una cuenta nueva, sin reservas, solo ve cómo empezar", async () => {
    mostrar(misReservasDePrueba({ proximas: [], historial: { reservas: [], total: 0, pagina: 1, porPagina: 10 } }));

    expect(await screen.findByText("No tienes partidos por jugar.")).toBeInTheDocument();
    expect(screen.queryByText(/lo mismo de siempre/i)).not.toBeInTheDocument();
  });

  it("muestra el crédito a favor si lo hay", async () => {
    vi.mocked(consultarMiCredito).mockResolvedValue("40.00");
    mostrar(misReservasDePrueba());

    expect(await screen.findByText("Tienes S/ 40.00 de crédito para tu próxima reserva. No vence.")).toBeInTheDocument();
  });

  it("si no se pudo consultar lo dice", async () => {
    vi.mocked(consultarMisReservas).mockResolvedValue({ tipo: "error", mensaje: "No hay conexión con el servidor." });
    render(<MiPrevia />);

    expect(await screen.findByRole("alert")).toHaveTextContent("No hay conexión con el servidor.");
  });
});
