import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { misReservasDePrueba, unaReservaEnMiLista } from "../../../../test/features/reservas/mis-reservas-de-prueba";
import { consultarMisReservas } from "../servicios/mis-reservas.api";
import { MisReservas } from "./mis-reservas";

vi.mock("@/compartido/avisos/canal-de-avisos", () => ({ escucharAvisos: () => () => undefined }));
vi.mock("../servicios/mis-reservas.api", async (original) => ({
  ...(await original<typeof import("../servicios/mis-reservas.api")>()),
  consultarMisReservas: vi.fn(),
}));

const mostrar = (valor = misReservasDePrueba(), pagina = 1) => {
  vi.mocked(consultarMisReservas).mockResolvedValue({ tipo: "consultado", valor });
  render(<MisReservas pagina={pagina} />);
};
const seccion = (nombre: string) => screen.findByRole("region", { name: nombre });

describe("MisReservas", () => {
  beforeEach(() => vi.resetAllMocks());

  it("muestra las próximas y el historial, cada reserva con enlace a su detalle", async () => {
    mostrar();

    const proximas = await seccion("Próximas");
    const enlace = within(proximas).getByRole("link", { name: /Cancha 1/ });
    expect(enlace).toHaveAttribute("href", "/inicio/mis-reservas/7K3Q9X");
    expect(enlace).toHaveTextContent("19:00–20:00");
    expect(enlace).toHaveTextContent("Confirmada");
    expect(enlace).toHaveTextContent("Falta pagar S/ 40.00");
    expect(within(await seccion("Historial")).getByRole("link", { name: /Cancha 1/ })).toHaveTextContent("Finalizada");
  });

  it("una reserva pagada dice que no queda saldo", async () => {
    mostrar(misReservasDePrueba({ proximas: [unaReservaEnMiLista({ saldo: "0.00" })] }));

    expect(within(await seccion("Próximas")).getByRole("link")).toHaveTextContent("Pagada");
  });

  it("un turno ya terminado que el local no cerró queda por cerrar en recepción, no en juego", async () => {
    mostrar(misReservasDePrueba({ proximas: [], historial: { reservas: [unaReservaEnMiLista({ estado: "EN_JUEGO" })], total: 1, pagina: 1, porPagina: 10 } }));

    const enlace = within(await seccion("Historial")).getByRole("link");
    expect(enlace).toHaveTextContent("Por cerrar en recepción");
    expect(enlace).not.toHaveTextContent("En juego");
  });

  it("sin reservas lo dice y ofrece ir al mapa de turnos", async () => {
    mostrar(misReservasDePrueba({ proximas: [], historial: { reservas: [], total: 0, pagina: 1, porPagina: 10 } }));

    expect(await screen.findByText("Aún no tienes reservas")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver turnos libres" })).toHaveAttribute("href", "/reservar");
    expect(screen.queryByRole("region", { name: "Historial" })).not.toBeInTheDocument();
  });

  it("sin próximas, pero con historial, invita a reservar otro turno", async () => {
    mostrar(misReservasDePrueba({ proximas: [] }));

    expect(within(await seccion("Próximas")).getByText("No tienes turnos por jugar.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Reservar un turno" })).toHaveAttribute("href", "/reservar");
  });

  it("el historial pasa de página con enlaces", async () => {
    mostrar(misReservasDePrueba({ historial: { reservas: [unaReservaEnMiLista({ estado: "FINALIZADA" })], total: 25, pagina: 2, porPagina: 10 } }), 2);

    const paginas = await screen.findByRole("navigation", { name: "Páginas del historial" });
    expect(paginas).toHaveTextContent("2 de 3");
    expect(within(paginas).getByRole("link", { name: "Página siguiente" })).toHaveAttribute("href", "/inicio/mis-reservas?pagina=3");
    expect(within(paginas).getByRole("link", { name: "Página anterior" })).toHaveAttribute("href", "/inicio/mis-reservas");
  });

  it("si no se pudieron cargar, lo dice", async () => {
    vi.mocked(consultarMisReservas).mockResolvedValue({ tipo: "error", mensaje: "No hay conexión. Revisa tu internet y vuelve a intentarlo." });

    render(<MisReservas pagina={1} />);

    expect(await screen.findByRole("alert")).toHaveTextContent("No hay conexión.");
  });
});
