import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AvisoDeDatosDelLocal } from "./aviso-de-datos-del-local";

describe("AvisoDeDatosDelLocal", () => {
  it("sin datos del local avisa qué muestra la web y lleva a completarlos", () => {
    render(<AvisoDeDatosDelLocal hayDatos={false} />);

    expect(screen.getByRole("region", { name: "Faltan los datos del local" })).toHaveTextContent("la web dice «se configura en administración»");
    expect(screen.getByRole("link", { name: "Completar los datos del local" })).toHaveAttribute("href", "/administracion/datos-del-local");
  });

  it("con datos guardados no muestra nada", () => {
    const { container } = render(<AvisoDeDatosDelLocal hayDatos />);

    expect(container).toBeEmptyDOMElement();
  });
});
