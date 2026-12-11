import { cleanup, render, screen, within } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clubDePrueba } from "../../../../test/compartido/club/club-de-prueba";
import { CatalogoDeCanchas } from "./catalogo-de-canchas";

vi.mock("next/image", () => ({ default: ({ alt, loading }: { alt: string; loading?: string }) => createElement("img", { alt, loading }) }));

describe("CatalogoDeCanchas", () => {
  afterEach(cleanup);

  it("muestra cada cancha con su foto, su descripción, sus precios y el botón para reservarla", () => {
    render(<CatalogoDeCanchas club={clubDePrueba()} />);

    const ficha = screen.getByRole("article", { name: "Cancha 1" });
    expect(within(ficha).getByRole("img", { name: "Foto referencial de una cancha de fútbol 5" })).toBeInTheDocument();
    expect(ficha).toHaveTextContent("Cancha de fútbol 5 con luz para jugar de día y de noche. Junto al ingreso.");
    expect(ficha).toHaveTextContent("Bancas");
    expect(ficha).toHaveTextContent("De díaS/ 60.00");
    expect(ficha).toHaveTextContent("De nocheS/ 80.00");
    expect(ficha).toHaveTextContent("Turno de 1 h, IGV incluido");
    expect(within(ficha).getByRole("link", { name: "Reservar Cancha 1" })).toHaveAttribute("href", "/reservar?tipo=FUTBOL_5&cancha=1");
    expect(screen.getAllByRole("article")).toHaveLength(3);
  });

  it("una cancha de un tipo sin precio lo dice y no ofrece reservar", () => {
    render(<CatalogoDeCanchas club={clubDePrueba({ tarifas: [] })} />);

    const ficha = screen.getByRole("article", { name: "Cancha 3" });
    expect(ficha).toHaveTextContent("Precio por publicar");
    expect(within(ficha).queryByRole("link")).not.toBeInTheDocument();
  });

  it("las fotos de la primera fila cargan de inmediato y las demás al acercarse", () => {
    const club = clubDePrueba();
    const cuarta = { ...club.canchas[0], id: 4, nombre: "Cancha 4" };
    render(<CatalogoDeCanchas club={{ ...club, canchas: [...club.canchas, cuarta] }} />);

    const foto = (nombre: string) => within(screen.getByRole("article", { name: nombre })).getByRole("img");
    expect(foto("Cancha 1")).toHaveAttribute("loading", "eager");
    expect(foto("Cancha 3")).toHaveAttribute("loading", "eager");
    expect(foto("Cancha 4")).not.toHaveAttribute("loading", "eager");
  });

  it("sin canchas, lo dice", () => {
    render(<CatalogoDeCanchas club={clubDePrueba({ canchas: [] })} />);

    expect(screen.getByText("Pronto publicaremos nuestras canchas.")).toBeInTheDocument();
  });
});
