import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { clubDePrueba } from "../../../../test/compartido/club/club-de-prueba";
import { MarcadorDelLocal } from "./marcador-del-local";

describe("MarcadorDelLocal", () => {
  afterEach(cleanup);

  it("da cada cifra del local con lo que significa, y lleva a la página que la explica", () => {
    render(<MarcadorDelLocal club={clubDePrueba()} />);

    const marcador = screen.getByRole("region", { name: "El local en cifras" });
    expect(within(marcador).getAllByRole("link").map((enlace) => enlace.getAttribute("href"))).toEqual(["/canchas", "/precios", "/precios", "/legal/cancelaciones"]);
    expect(within(marcador).getByRole("link", { name: /^S\/ 30 para separar/ })).toHaveTextContent("El 50 % del turno. El resto, en el local.");
  });

  it("sin nada guardado no muestra el marcador", () => {
    render(<MarcadorDelLocal club={clubDePrueba({ canchas: [], tarifas: [], adelanto: null, cancelacion: null })} />);

    expect(screen.queryByRole("region", { name: "El local en cifras" })).not.toBeInTheDocument();
  });
});
