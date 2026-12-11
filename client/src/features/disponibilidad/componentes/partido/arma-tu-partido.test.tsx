import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mapaDePrueba, mapaDeTurnosLargos } from "../../../../../test/features/disponibilidad/mapa-de-prueba";
import { escucharCambios } from "@/compartido/disponibilidad/avisos-de-cambios";
import type { MapaDelDia } from "../../servicios/disponibilidad";
import { consultarMapa } from "../../servicios/disponibilidad.api";
import { ArmaTuPartido } from "./arma-tu-partido";
import { ProveedorDelPartido } from "./contexto-del-partido";

vi.mock("../../servicios/disponibilidad.api", () => ({ consultarMapa: vi.fn() }));
vi.mock("@/compartido/disponibilidad/avisos-de-cambios", () => ({ escucharCambios: vi.fn() }));

function mostrar(mapa: MapaDelDia = mapaDePrueba()) {
  vi.mocked(consultarMapa).mockResolvedValue({ tipo: "consultado", mapa });
  render(<ProveedorDelPartido><ArmaTuPartido /></ProveedorDelPartido>);
}

const panel = () => screen.findByRole("form", { name: "Arma tu partido" });
const horas = () => screen.getByRole("group", { name: "Hora de inicio" });

describe("ArmaTuPartido", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(escucharCambios).mockReturnValue(() => undefined);
  });

  it("dice cuántas canchas quedan libres a la hora elegida y lleva a elegirla con todo lo elegido", async () => {
    mostrar();

    expect(await panel()).toHaveTextContent("1 cancha libre mañana a las 17:00");
    expect(await panel()).toHaveTextContent("S/ 60.00 el turno separas con S/ 30.00");
    expect(screen.getByRole("link", { name: "Elegir cancha" })).toHaveAttribute("href", "/reservar?fecha=2026-11-25&tipo=FUTBOL_5&desde=17%3A00&cancha=1");
  });

  it("con turnos de más de una hora, cada hora dice hasta cuándo va y el cierre da el turno completo", async () => {
    mostrar(mapaDeTurnosLargos());

    expect(await panel()).toHaveTextContent("1 cancha libre mañana de 15:00 a 17:00");
    expect(within(horas()).getByRole("button", { name: "15:00 a 17:00, 1 libre" })).toHaveAttribute("aria-pressed", "true");
  });

  it("el turno que cruza a la noche se distingue y el cierre explica su cobro en proporción", async () => {
    const usuario = userEvent.setup();
    mostrar(mapaDeTurnosLargos());

    await usuario.click(await screen.findByRole("button", { name: "17:00 a 19:00, empieza de día y termina de noche, 1 libre" }));

    expect(await panel()).toHaveTextContent("S/ 70.00 el turno");
    expect(screen.getByText("Cobrado en proporción: 1 h de día y 1 h de noche.")).toBeInTheDocument();
  });

  it("el turno corto del final se marca, y el «desde» de la noche cuenta solo turnos completos", async () => {
    const usuario = userEvent.setup();
    mostrar(mapaDeTurnosLargos());

    await usuario.click(await screen.findByRole("button", { name: "De noche · desde S/ 80.00" }));
    await usuario.click(within(horas()).getByRole("button", { name: "21:00 a 22:00, turno corto, 1 libre" }));

    expect(screen.getByText("Turno corto de 1 h, cobrado en proporción.")).toBeInTheDocument();
  });

  it("al cambiar de franja elige su primera hora con canchas libres y el cierre la sigue", async () => {
    const usuario = userEvent.setup();
    mostrar();
    expect(await panel()).toHaveTextContent("1 cancha libre mañana a las 17:00");

    await usuario.click(screen.getByRole("button", { name: /^De noche/ }));

    expect(within(horas()).getByRole("button", { name: "18:00, 1 libre" })).toHaveAttribute("aria-pressed", "true");
    expect(await panel()).toHaveTextContent("1 cancha libre mañana a las 18:00");
    expect(screen.getByRole("link", { name: "Elegir cancha" })).toHaveAttribute("href", expect.stringContaining("desde=18%3A00"));
  });

  it("cada hora dice cuántas canchas quedan; una llena no se puede elegir", async () => {
    const usuario = userEvent.setup();
    mostrar();
    await usuario.click(within(await panel()).getByRole("button", { name: /^De noche/ }));

    expect(within(horas()).getByRole("button", { name: "18:00, 1 libre" })).toBeEnabled();
    expect(within(horas()).getByRole("button", { name: "20:00, lleno" })).toBeDisabled();
    await usuario.click(within(horas()).getByRole("button", { name: "18:00, 1 libre" }));
    expect(screen.getByRole("link", { name: "Elegir cancha" })).toHaveAttribute("href", "/reservar?fecha=2026-11-25&tipo=FUTBOL_5&desde=18%3A00&cancha=1");
  });

  it("muestra la semana desde hoy y al elegir otro día lo consulta", async () => {
    const usuario = userEvent.setup();
    mostrar();
    const dias = within(await panel()).getByRole("group", { name: "Día" });

    expect(within(dias).getAllByRole("button")).toHaveLength(7);
    expect(within(dias).getByRole("button", { name: /25 de noviembre/ })).toHaveAttribute("aria-pressed", "true");
    await usuario.click(within(dias).getByRole("button", { name: /28 de noviembre/ }));

    expect(consultarMapa).toHaveBeenLastCalledWith("2026-11-28", expect.any(AbortSignal));
  });

  it("al cambiar de día, no deja escoger una hora del día anterior mientras llega el mapa", async () => {
    const usuario = userEvent.setup();
    mostrar();
    await screen.findByRole("link", { name: "Elegir cancha" });
    const consulta = Promise.withResolvers<Awaited<ReturnType<typeof consultarMapa>>>();
    vi.mocked(consultarMapa).mockReturnValueOnce(consulta.promise);
    const fecha = "2026-11-28";
    await usuario.click(within(await panel()).getByRole("button", { name: /28 de noviembre/ }));

    expect(within(horas()).getByRole("button", { name: "17:00, 1 libre" })).toBeDisabled();
    expect(screen.queryByRole("link", { name: "Elegir cancha" })).not.toBeInTheDocument();

    consulta.resolve({ tipo: "consultado", mapa: mapaDePrueba({ fecha }) });
    expect(await screen.findByRole("link", { name: "Elegir cancha" })).toHaveAttribute("href", expect.stringContaining(`fecha=${fecha}`));
  });

  it("un día que el local no abre lo dice y no ofrece elegir cancha", async () => {
    mostrar(mapaDePrueba({ local: "CERRADO" }));

    expect(await panel()).toHaveTextContent("El local no abre este día. Elige otro.");
    expect(screen.queryByRole("link", { name: "Elegir cancha" })).not.toBeInTheDocument();
  });

  it("si el día ya no tiene horas libres, ofrece ver el día siguiente", async () => {
    const usuario = userEvent.setup();
    mostrar(mapaDePrueba({ ahora: "2026-11-26T03:00:00.000Z" }));

    expect(await panel()).toHaveTextContent("Ya no quedan horas con canchas libres este día.");
    await usuario.click(screen.getByRole("button", { name: "Ver el día siguiente" }));

    expect(consultarMapa).toHaveBeenLastCalledWith("2026-11-26", expect.any(AbortSignal));
  });

  it("un tipo de cancha sin precio lo dice en vez de decir que está lleno", async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(within(await panel()).getByRole("button", { name: "Fútbol 7" }));

    expect(await panel()).toHaveTextContent("Fútbol 7 todavía no tiene precio: pronto se podrá reservar.");
    expect(screen.queryByRole("link", { name: "Elegir cancha" })).not.toBeInTheDocument();
  });

  it("si falla la consulta de otro día, lo dice y deja volver a intentarlo", async () => {
    const usuario = userEvent.setup();
    mostrar();
    await panel();
    vi.mocked(consultarMapa).mockResolvedValueOnce({ tipo: "error", mensaje: "No hay conexión con el servidor." });

    await usuario.click(await screen.findByRole("button", { name: /26 de noviembre/i }));

    expect(await within(await panel()).findByRole("alert")).toHaveTextContent("No hay conexión con el servidor.");
    vi.mocked(consultarMapa).mockResolvedValueOnce({ tipo: "consultado", mapa: mapaDePrueba({ fecha: "2026-11-26" }) });
    await usuario.click(screen.getByRole("button", { name: "Volver a intentar" }));
    expect(await screen.findByRole("link", { name: "Elegir cancha" })).toHaveAttribute("href", expect.stringContaining("fecha=2026-11-26"));
  });

  it("si no se pudo consultar lo dice dentro del panel", async () => {
    vi.mocked(consultarMapa).mockResolvedValue({ tipo: "error", mensaje: "No hay conexión con el servidor." });
    render(<ProveedorDelPartido><ArmaTuPartido /></ProveedorDelPartido>);

    expect(await within(await panel()).findByRole("alert")).toHaveTextContent("No hay conexión con el servidor.");
  });
});
