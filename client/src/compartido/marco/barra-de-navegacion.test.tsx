import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cerrarSesion } from "../sesion/sesion.api";
import { BarraDeNavegacion } from "./barra-de-navegacion";

const ruta = vi.hoisted(() => ({ actual: "/administracion/recepcionistas" }));
vi.mock("@/compartido/avisos/canal-de-avisos", () => ({ escucharAvisos: () => () => undefined }));
vi.mock("next/navigation", () => ({ usePathname: () => ruta.actual }));
vi.mock("../sesion/sesion.api", () => ({ cerrarSesion: vi.fn(), consultarTiempoRestante: vi.fn() }));
const VENCE = new Date(Date.now() + 15 * 60_000).toISOString();

describe("BarraDeNavegacion", () => {
  afterEach(cleanup);

  it("muestra las secciones del rol y marca la actual", () => {
    render(<BarraDeNavegacion rol="ADMINISTRADOR" venceEn={VENCE} />);

    const navegacion = screen.getByRole("navigation", { name: "Secciones" });
    expect(within(navegacion).getAllByRole("link").map((enlace) => enlace.textContent)).toEqual([
      "Resumen",
      "Agenda",
      "Cancelaciones",
      "Recepcionistas",
      "Reglas de reserva",
      "Canchas",
      "Adicionales",
      "Reclamos",
    ]);
    expect(within(navegacion).getByRole("link", { name: "Recepcionistas" })).toHaveAttribute("aria-current", "page");
    expect(within(navegacion).getByRole("link", { name: "Resumen" })).not.toHaveAttribute("aria-current");
  });

  it("el menú de la cuenta lleva a la cuenta propia desde cualquier panel", async () => {
    ruta.actual = "/recepcion/cuenta";
    render(<BarraDeNavegacion rol="RECEPCIONISTA" venceEn={VENCE} />);
    const boton = screen.getByRole("button", { name: "Mi cuenta" });
    expect(screen.getByRole("link", { name: "Mi caja" })).toHaveAttribute("href", "/recepcion/caja");

    expect(boton).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(boton);

    expect(boton).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Ver mi cuenta" })).toHaveAttribute("href", "/recepcion/cuenta");
    expect(screen.getByRole("link", { name: "Ver mi cuenta" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "Historial de cambios" })).not.toBeInTheDocument();
    ruta.actual = "/administracion/recepcionistas";
  });

  it("solo administración ve el historial de cambios en el menú", async () => {
    render(<BarraDeNavegacion rol="ADMINISTRADOR" venceEn={VENCE} />);

    await userEvent.click(screen.getByRole("button", { name: "Mi cuenta" }));

    expect(screen.getByRole("link", { name: "Historial de cambios" })).toHaveAttribute("href", "/administracion/historial");
    expect(screen.getByRole("link", { name: "Cierres de caja" })).toHaveAttribute("href", "/administracion/caja");
    expect(screen.getByRole("button", { name: "Cerrar sesión" })).toBeInTheDocument();
  });

  it("solo administración llega a los datos del local desde el menú", async () => {
    const usuario = userEvent.setup();
    ruta.actual = "/administracion";
    render(<BarraDeNavegacion rol="ADMINISTRADOR" venceEn={VENCE} />);

    await usuario.click(screen.getByRole("button", { name: "Mi cuenta" }));

    expect(screen.getByRole("link", { name: "Datos del local" })).toHaveAttribute("href", "/administracion/datos-del-local");
  });

  it.each(["RECEPCIONISTA", "JUGADOR"] as const)("%s no ve los datos del local en el menú", async (rol) => {
    const usuario = userEvent.setup();
    render(<BarraDeNavegacion rol={rol} venceEn={VENCE} />);

    await usuario.click(screen.getByRole("button", { name: "Mi cuenta" }));

    expect(screen.queryByRole("link", { name: "Datos del local" })).not.toBeInTheDocument();
  });

  it("el menú se cierra con Escape y devuelve el foco al botón", async () => {
    render(<BarraDeNavegacion rol="ADMINISTRADOR" venceEn={VENCE} />);
    const boton = screen.getByRole("button", { name: "Mi cuenta" });

    await userEvent.click(boton);
    await userEvent.keyboard("{Escape}");

    expect(boton).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: "Ver mi cuenta" })).not.toBeInTheDocument();
    expect(boton).toHaveFocus();
  });

  it("el menú se cierra al tocar fuera de él", async () => {
    render(<BarraDeNavegacion rol="ADMINISTRADOR" venceEn={VENCE} />);

    await userEvent.click(screen.getByRole("button", { name: "Mi cuenta" }));
    await userEvent.click(screen.getByText("Administración"));

    expect(screen.queryByRole("link", { name: "Ver mi cuenta" })).not.toBeInTheDocument();
  });

  it("identifica el panel del rol", () => {
    render(<BarraDeNavegacion rol="RECEPCIONISTA" venceEn={VENCE} />);

    expect(screen.getByText("Recepción")).toBeInTheDocument();
  });

  it.each([
    ["ADMINISTRADOR", "La Previa: ir al resumen", "/administracion"],
    ["RECEPCIONISTA", "La Previa: ir a la agenda", "/recepcion"],
    ["JUGADOR", "La Previa: ir a la página principal", "/"],
  ] as const)("la marca lleva %s a su inicio", (rol, nombre, destino) => {
    render(<BarraDeNavegacion rol={rol} venceEn={VENCE} />);

    expect(screen.getByRole("link", { name: nombre })).toHaveAttribute("href", destino);
  });

  it("el personal puede ver la página principal desde el menú de la cuenta", async () => {
    const usuario = userEvent.setup();
    ruta.actual = "/administracion";
    render(<BarraDeNavegacion rol="ADMINISTRADOR" venceEn={VENCE} />);

    await usuario.click(screen.getByRole("button", { name: "Mi cuenta" }));

    const principal = screen.getByRole("link", { name: "Ver la página principal" });
    expect(principal).toHaveAttribute("href", "/");
    expect(principal).not.toHaveAttribute("aria-current");
  });

  it("al jugador la página principal se la da la marca, no el menú", async () => {
    const usuario = userEvent.setup();
    ruta.actual = "/inicio";
    render(<BarraDeNavegacion rol="JUGADOR" venceEn={VENCE} />);

    await usuario.click(screen.getByRole("button", { name: "Mi cuenta" }));

    expect(screen.queryByRole("link", { name: "Ver la página principal" })).not.toBeInTheDocument();
  });

  it("sin secciones la marca no es un enlace, para no saltarse el primer ingreso", () => {
    render(<BarraDeNavegacion rol="ADMINISTRADOR" conSecciones={false} venceEn={VENCE} />);

    expect(screen.queryByRole("link", { name: /^La Previa/ })).not.toBeInTheDocument();
    expect(screen.getByText("La Previa")).toBeInTheDocument();
  });

  it("sin secciones muestra el rol y solo ofrece cerrar la sesión", () => {
    render(<BarraDeNavegacion rol="RECEPCIONISTA" conSecciones={false} venceEn={VENCE} />);

    expect(screen.getByText("Recepción")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Secciones" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mi cuenta" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cerrar sesión" })).toBeInTheDocument();
  });

  it("sin rol solo ofrece cerrar la sesión", () => {
    render(<BarraDeNavegacion venceEn={VENCE} />);

    expect(screen.queryByRole("navigation", { name: "Secciones" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cerrar sesión" })).toBeInTheDocument();
  });

  it("avisa si no pudo cerrar la sesión", async () => {
    vi.mocked(cerrarSesion).mockRejectedValue(new Error("sin conexión"));
    render(<BarraDeNavegacion rol="JUGADOR" venceEn={VENCE} />);

    await userEvent.click(screen.getByRole("button", { name: "Mi cuenta" }));
    await userEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos cerrar tu sesión");
  });
});
