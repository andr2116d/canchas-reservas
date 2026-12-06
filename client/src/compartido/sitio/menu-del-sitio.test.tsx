import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MenuDelSitio } from "./menu-del-sitio";
import { SECCIONES_DEL_JUGADOR, SECCIONES_SIN_CUENTA } from "./rutas-del-sitio";

const ruta = vi.hoisted(() => ({ actual: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => ruta.actual }));

const enlaces = () => screen.getAllByRole("link").map((enlace) => [enlace.textContent, enlace.getAttribute("href")]);

describe("MenuDelSitio", () => {
  afterEach(cleanup);

  it("lleva a la página propia de cada sección, cada una con su nombre a la vista", () => {
    render(<MenuDelSitio />);

    expect(enlaces()).toEqual([
      ["Canchas", "/canchas"],
      ["Precios", "/precios"],
      ["Preguntas", "/preguntas"],
      ["Contacto", "/contacto"],
    ]);
  });

  it("sin cuenta, pone reservar al centro de las secciones", () => {
    render(<MenuDelSitio secciones={SECCIONES_SIN_CUENTA} />);

    expect(enlaces().map(([texto]) => texto)).toEqual(["Canchas", "Precios", "Reservar", "Preguntas", "Contacto"]);
    expect(screen.getByRole("link", { name: "Reservar" })).toHaveAttribute("href", "/reservar");
  });

  it("no ofrece un botón «Menú»: las secciones siempre están a la vista", () => {
    render(<MenuDelSitio />);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("marca la sección en la que se está", () => {
    ruta.actual = "/precios";
    render(<MenuDelSitio />);

    expect(screen.getByRole("link", { name: "Precios" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Canchas" })).not.toHaveAttribute("aria-current");
  });

  it("con la cuenta de jugador lleva a su previa, a reservar, al centro, y a sus reservas", () => {
    ruta.actual = "/inicio/mis-reservas/LP-123";
    render(<MenuDelSitio secciones={SECCIONES_DEL_JUGADOR} />);

    expect(enlaces().map(([texto]) => texto)).toEqual(["Mi previa", "Reservar", "Mis reservas"]);
    expect(screen.getByRole("link", { name: "Mis reservas" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Mi previa" })).not.toHaveAttribute("aria-current");
  });
});
