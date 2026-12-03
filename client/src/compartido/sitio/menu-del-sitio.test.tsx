import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MenuDelSitio } from "./menu-del-sitio";
import { SECCIONES_DEL_JUGADOR } from "./rutas-del-sitio";

const ruta = vi.hoisted(() => ({ actual: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => ruta.actual }));

describe("MenuDelSitio", () => {
  afterEach(cleanup);

  it("lleva a cada sección de la portada desde cualquier página", () => {
    render(<MenuDelSitio />);

    expect(screen.getByRole("link", { name: "Canchas" })).toHaveAttribute("href", "/#canchas");
    expect(screen.getByRole("link", { name: "Contacto" })).toHaveAttribute("href", "/#contacto");
  });

  it("en el celular se abre con «Menú» y se cierra al elegir una sección", async () => {
    const usuario = userEvent.setup();
    render(<MenuDelSitio />);
    const boton = screen.getByRole("button", { name: "Menú" });

    await usuario.click(boton);
    expect(boton).toHaveAttribute("aria-expanded", "true");
    expect(boton).toHaveTextContent("Cerrar");
    await usuario.click(screen.getByRole("link", { name: "Precios" }));

    expect(boton).toHaveAttribute("aria-expanded", "false");
  });

  it("incluye «Ingresar» en el menú móvil cuando no hay sesión y se cierra al pulsarlo", async () => {
    const usuario = userEvent.setup();
    render(<MenuDelSitio mostrarIngreso />);
    const boton = screen.getByRole("button", { name: "Menú" });

    await usuario.click(boton);
    const ingresar = screen.getByRole("link", { name: "Ingresar" });
    expect(ingresar).toHaveAttribute("href", "/iniciar-sesion");

    await usuario.click(ingresar);
    expect(boton).toHaveAttribute("aria-expanded", "false");
  });

  it("reservar es su propia página y se marca cuando se está en ella", () => {
    ruta.actual = "/reservar";
    render(<MenuDelSitio />);

    expect(screen.getByRole("link", { name: "Reservar" })).toHaveAttribute("href", "/reservar");
    expect(screen.getByRole("link", { name: "Reservar" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Canchas" })).not.toHaveAttribute("aria-current");
  });

  it("con la cuenta de jugador lleva a reservar, a su previa y a sus reservas", () => {
    ruta.actual = "/inicio/mis-reservas/LP-123";
    render(<MenuDelSitio secciones={SECCIONES_DEL_JUGADOR} />);

    expect(screen.getAllByRole("link").map((enlace) => enlace.textContent)).toEqual(["Reservar", "Mi previa", "Mis reservas"]);
    expect(screen.getByRole("link", { name: "Mis reservas" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Mi previa" })).not.toHaveAttribute("aria-current");
  });

  it("no muestra «Ingresar» en el menú móvil cuando ya hay sesión", () => {
    render(<MenuDelSitio mostrarIngreso={false} />);

    expect(screen.queryByRole("link", { name: "Ingresar" })).not.toBeInTheDocument();
  });
});
