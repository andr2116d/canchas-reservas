import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CargarPaginaCompleta } from "./cargar-pagina-completa";

describe("CargarPaginaCompleta", () => {
  const original = window.location;
  afterEach(() => Object.defineProperty(window, "location", { value: original, configurable: true }));

  it("vuelve a pedir la misma dirección como página completa y mientras tanto dice que carga", () => {
    const replace = vi.fn();
    Object.defineProperty(window, "location", { value: { href: "http://localhost/registro?cancha=4", replace }, configurable: true });

    render(<CargarPaginaCompleta />);

    expect(replace).toHaveBeenCalledWith("http://localhost/registro?cancha=4");
    expect(screen.getByText("Cargando…")).toBeInTheDocument();
  });
});
