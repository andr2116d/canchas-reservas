import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PaginacionConEnlaces } from "./paginacion-con-enlaces";

const enlaceA = (pagina: number) => `/lista?pagina=${pagina}`;

describe("PaginacionConEnlaces", () => {
  it("lleva a la página anterior y a la siguiente y dice en cuál está", () => {
    render(<PaginacionConEnlaces pagina={2} paginas={3} enlaceA={enlaceA} etiqueta="Páginas del historial" />);

    const navegacion = screen.getByRole("navigation", { name: "Páginas del historial" });
    expect(navegacion).toHaveTextContent("2 de 3");
    expect(screen.getByRole("link", { name: "Página anterior" })).toHaveAttribute("href", "/lista?pagina=1");
    expect(screen.getByRole("link", { name: "Página siguiente" })).toHaveAttribute("href", "/lista?pagina=3");
  });

  it("en la primera y en la última, el paso que no existe queda desactivado", () => {
    const { rerender } = render(<PaginacionConEnlaces pagina={1} paginas={3} enlaceA={enlaceA} />);
    expect(screen.getByRole("link", { name: "Página anterior" })).toHaveAttribute("aria-disabled", "true");

    rerender(<PaginacionConEnlaces pagina={3} paginas={3} enlaceA={enlaceA} />);
    expect(screen.getByRole("link", { name: "Página siguiente" })).toHaveAttribute("aria-disabled", "true");
  });

  it("con una sola página no se muestra", () => {
    render(<PaginacionConEnlaces pagina={1} paginas={1} enlaceA={enlaceA} />);

    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });
});
