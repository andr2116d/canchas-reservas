import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EnlaceConElTurno } from "./enlace-con-el-turno";
import { VentanaDeAcceso } from "./ventana-de-acceso";

const navegacion = vi.hoisted(() => ({ ruta: "/iniciar-sesion", volver: vi.fn(), empujar: vi.fn(), reemplazar: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => navegacion.ruta,
  useRouter: () => ({ back: navegacion.volver, push: navegacion.empujar, replace: navegacion.reemplazar }),
}));

const TURNO = "?cancha=1&fecha=2026-12-11&desde=06%3A30";

function ventana() {
  return (
    <VentanaDeAcceso
      ingreso={<EnlaceConElTurno href="/registro">Crea tu cuenta de jugador</EnlaceConElTurno>}
      registro={<EnlaceConElTurno href="/iniciar-sesion">Inicia sesión</EnlaceConElTurno>}
    />
  );
}

describe("VentanaDeAcceso", () => {
  beforeEach(() => {
    navegacion.ruta = "/iniciar-sesion";
    window.history.replaceState(null, "", `/iniciar-sesion${TURNO}`);
  });
  afterEach(() => vi.restoreAllMocks());

  it("en /iniciar-sesion muestra el ingreso en una ventana con ese nombre", () => {
    render(ventana());

    expect(screen.getByRole("dialog", { name: "Inicia sesión" })).toHaveAttribute("open");
    expect(screen.getByRole("link", { name: "Crea tu cuenta de jugador" })).toBeInTheDocument();
  });

  it("en /registro muestra el registro en una ventana con ese nombre", () => {
    navegacion.ruta = "/registro";

    render(ventana());

    expect(screen.getByRole("dialog", { name: "Crea tu cuenta de jugador" })).toHaveAttribute("open");
    expect(screen.getByRole("link", { name: "Inicia sesión" })).toBeInTheDocument();
  });

  it("pasar al registro reemplaza la dirección con el turno, sin navegar ni cerrar la ventana", async () => {
    const reemplazarDireccion = vi.spyOn(window.history, "replaceState");
    const { rerender } = render(ventana());
    const dialogo = screen.getByRole("dialog", { name: "Inicia sesión" });

    await userEvent.click(screen.getByRole("link", { name: "Crea tu cuenta de jugador" }));
    navegacion.ruta = "/registro";
    rerender(ventana());

    expect(reemplazarDireccion).toHaveBeenCalledWith(null, "", `/registro${TURNO}`);
    const ventanaDelRegistro = screen.getByRole("dialog", { name: "Crea tu cuenta de jugador" });
    expect(ventanaDelRegistro).toBe(dialogo);
    expect(ventanaDelRegistro).toHaveAttribute("open");
    expect(screen.getByRole("group", { name: "Crea tu cuenta de jugador" })).toHaveFocus();
    expect(navegacion.empujar).not.toHaveBeenCalled();
    expect(navegacion.reemplazar).not.toHaveBeenCalled();
    expect(navegacion.volver).not.toHaveBeenCalled();
  });

  it("volver al ingreso desde el registro también reemplaza la dirección", async () => {
    navegacion.ruta = "/registro";
    window.history.replaceState(null, "", `/registro${TURNO}`);
    const reemplazarDireccion = vi.spyOn(window.history, "replaceState");
    render(ventana());

    await userEvent.click(screen.getByRole("link", { name: "Inicia sesión" }));

    expect(reemplazarDireccion).toHaveBeenCalledWith(null, "", `/iniciar-sesion${TURNO}`);
  });

  it("con Ctrl o Cmd el enlace se abre aparte: la ventana no cambia", () => {
    const reemplazarDireccion = vi.spyOn(window.history, "replaceState");
    render(ventana());
    const enlace = screen.getByRole("link", { name: "Crea tu cuenta de jugador" });

    const siguio = fireEvent.click(enlace, { ctrlKey: true });
    fireEvent.click(enlace, { metaKey: true });

    expect(siguio).toBe(true);
    expect(reemplazarDireccion).not.toHaveBeenCalled();
    expect(enlace).toHaveAttribute("href", `/registro${TURNO}`);
  });
});
