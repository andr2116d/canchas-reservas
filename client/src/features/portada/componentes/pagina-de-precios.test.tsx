import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clubDePrueba } from "../../../../test/compartido/club/club-de-prueba";
import { PaginaDePrecios } from "./pagina-de-precios";

vi.mock("next/image", () => ({ default: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} /> }));

describe("PaginaDePrecios", () => {
  afterEach(cleanup);

  it("muestra el marcador con la cuenta por persona, la regla de cancelación y el material con su precio por unidad", () => {
    render(<PaginaDePrecios club={clubDePrueba()} />);

    expect(screen.getByRole("table", { name: "Precio de un turno por cancha, con IGV" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "¿Cuánto pone cada uno?" })).toBeInTheDocument();
    const siCancelas = screen.getByRole("region", { name: "Si cancelas" });
    expect(within(siCancelas).getByRole("link", { name: "Ver la política completa" })).toHaveAttribute("href", "/legal/cancelaciones");
    const material = screen.getByRole("region", { name: "Material que prestamos" });
    expect(within(material).getByText("Balón").closest("li")).toHaveTextContent("S/ 45.00");
    expect(within(material).getByRole("img", { name: /Foto referencial de un balón/ })).toBeInTheDocument();
  });

  it("explica el cobro en proporción, con un ejemplo de las tarifas, solo si algún turno cruza a la noche", () => {
    const club = clubDePrueba();
    const { rerender } = render(<PaginaDePrecios club={club} />);
    expect(screen.queryByRole("region", { name: "Turnos que cruzan a la noche" })).not.toBeInTheDocument();

    rerender(<PaginaDePrecios club={{ ...club, tarifas: [{ ...club.tarifas[0], cruzaLaNoche: true }] }} />);

    expect(screen.getByRole("region", { name: "Turnos que cruzan a la noche" })).toHaveTextContent("la mitad de S/ 60.00 más la mitad de S/ 80.00 = S/ 70.00");
  });

  it("dice cómo se cobra con el adelanto guardado y los topes de cada medio", () => {
    render(<PaginaDePrecios club={clubDePrueba()} />);

    const cobro = screen.getByRole("region", { name: "Cómo se cobra" });
    expect(cobro).toHaveTextContent("50 %del turno para separarlo, o pagas el total.");
    expect(cobro).toHaveTextContent("S/ 2000por cobro con Yape");
    expect(cobro).toHaveTextContent("Los montos van en múltiplos de 10 céntimos, redondeados a tu favor: lo que pagas, hacia abajo; lo que recibes, hacia arriba.");
  });

  it("al cancelar dice en soles lo que vuelve del adelanto de un turno real", () => {
    render(<PaginaDePrecios club={clubDePrueba()} />);

    const tabla = within(screen.getByRole("region", { name: "Si cancelas" })).getByRole("table");
    expect(within(tabla).getByRole("columnheader", { name: "Con S/ 40.00 de adelanto (fútbol 5 de noche)" })).toBeInTheDocument();
    expect(within(tabla).getAllByRole("row").map((fila) => fila.lastChild?.textContent)).toEqual(["Con S/ 40.00 de adelanto (fútbol 5 de noche)", "S/ 40.00", "S/ 0.00"]);
  });

  it("sin material activo no muestra ese bloque", () => {
    render(<PaginaDePrecios club={clubDePrueba({ adicionales: [] })} />);

    expect(screen.queryByRole("region", { name: "Material que prestamos" })).not.toBeInTheDocument();
  });

  it("sin tarifas no inventa precios ni muestra la cuenta por persona", () => {
    render(<PaginaDePrecios club={clubDePrueba({ tarifas: [] })} />);

    expect(screen.getByText("Pronto publicaremos nuestros precios.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "¿Cuánto pone cada uno?" })).not.toBeInTheDocument();
  });
});
