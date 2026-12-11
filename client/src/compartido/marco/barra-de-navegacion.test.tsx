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

  it("muestra las secciones operativas de administración y agrupa el resto en Configuración", async () => {
    const usuario = userEvent.setup();
    ruta.actual = "/administracion/caja";
    render(<BarraDeNavegacion rol="ADMINISTRADOR" venceEn={VENCE} />);

    const navegacion = screen.getByRole("navigation", { name: "Secciones" });
    expect(within(navegacion).getAllByRole("link").map((enlace) => enlace.textContent)).toEqual([
      "Resumen",
      "Agenda",
      "Caja",
      "Cancelaciones",
      "Reclamos",
    ]);
    expect(within(navegacion).getByRole("link", { name: "Caja" })).toHaveAttribute("href", "/administracion/caja");
    expect(within(navegacion).getByRole("link", { name: "Caja" })).toHaveAttribute("aria-current", "page");
    expect(within(navegacion).getByRole("link", { name: "Resumen" })).not.toHaveAttribute("aria-current");

    const configuracion = within(navegacion).getByRole("button", { name: "Configuración" });
    expect(configuracion).toHaveAttribute("aria-expanded", "false");
    expect(configuracion).not.toHaveAttribute("data-actual");

    await usuario.click(configuracion);

    expect(configuracion).toHaveAttribute("aria-expanded", "true");
    expect(within(navegacion).getByRole("link", { name: "Reglas de reserva" })).toHaveAttribute("href", "/administracion/reglas-de-reserva");
    expect(within(navegacion).getByRole("link", { name: "Canchas" })).toHaveAttribute("href", "/administracion/canchas");
    expect(within(navegacion).getByRole("link", { name: "Adicionales" })).toHaveAttribute("href", "/administracion/adicionales");
    expect(within(navegacion).getByRole("link", { name: "Recepcionistas" })).toHaveAttribute("href", "/administracion/recepcionistas");
    expect(within(navegacion).getByRole("link", { name: "Datos del local" })).toHaveAttribute("href", "/administracion/datos-del-local");
    expect(within(navegacion).getByRole("link", { name: "Historial de cambios" })).toHaveAttribute("href", "/administracion/historial");
  });

  it("marca Configuración y su enlace activo cuando administración está en una sección de configuración", async () => {
    const usuario = userEvent.setup();
    ruta.actual = "/administracion/recepcionistas";
    render(<BarraDeNavegacion rol="ADMINISTRADOR" venceEn={VENCE} />);

    const configuracion = screen.getByRole("button", { name: "Configuración" });
    expect(configuracion).toHaveAttribute("data-actual", "true");

    await usuario.click(configuracion);

    expect(screen.getByRole("link", { name: "Recepcionistas" })).toHaveAttribute("aria-current", "page");
    await usuario.keyboard("{Escape}");
    expect(configuracion).toHaveAttribute("aria-expanded", "false");
    expect(configuracion).toHaveFocus();
  });

  it("el menú de la cuenta lleva a la cuenta propia desde cualquier panel", async () => {
    ruta.actual = "/recepcion/cuenta";
    render(<BarraDeNavegacion rol="RECEPCIONISTA" venceEn={VENCE} />);
    const boton = screen.getByRole("button", { name: "Mi cuenta" });
    expect(screen.getByRole("link", { name: "Mi caja" })).toHaveAttribute("href", "/recepcion/caja");
    expect(screen.queryByRole("button", { name: "Configuración" })).not.toBeInTheDocument();

    expect(boton).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(boton);

    expect(boton).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Ver mi cuenta" })).toHaveAttribute("href", "/recepcion/cuenta");
    expect(screen.getByRole("link", { name: "Ver mi cuenta" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "Historial de cambios" })).not.toBeInTheDocument();
    ruta.actual = "/administracion/recepcionistas";
  });

  it("en administración, Mi cuenta deja solo la cuenta, la página principal y cerrar sesión", async () => {
    const usuario = userEvent.setup();
    ruta.actual = "/administracion";
    render(<BarraDeNavegacion rol="ADMINISTRADOR" venceEn={VENCE} />);

    await usuario.click(screen.getByRole("button", { name: "Mi cuenta" }));

    expect(screen.getByRole("link", { name: "Ver mi cuenta" })).toHaveAttribute("href", "/administracion/cuenta");
    expect(screen.getByRole("link", { name: "Ver la página principal" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("button", { name: "Cerrar sesión" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Historial de cambios" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Cierres de caja" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Datos del local" })).not.toBeInTheDocument();
  });

  it.each(["RECEPCIONISTA", "JUGADOR"] as const)("%s no ve Configuración ni datos del local", async (rol) => {
    const usuario = userEvent.setup();
    render(<BarraDeNavegacion rol={rol} venceEn={VENCE} />);

    expect(screen.queryByRole("button", { name: "Configuración" })).not.toBeInTheDocument();
    await usuario.click(screen.getByRole("button", { name: "Mi cuenta" }));

    expect(screen.queryByRole("link", { name: "Datos del local" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Historial de cambios" })).not.toBeInTheDocument();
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
