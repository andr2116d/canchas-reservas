import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { clubDePrueba } from "../../../test/compartido/club/club-de-prueba";
import { IdentidadDelLocal } from "./identidad-del-local";

const dato = (termino: string) => screen.getByText(termino, { selector: "dt" }).nextElementSibling;

describe("IdentidadDelLocal", () => {
  it("da la razón social, el RUC y la dirección del local, cada uno con su nombre", () => {
    render(<IdentidadDelLocal local={clubDePrueba().local} />);

    expect(dato("Razón social")).toHaveTextContent("Inversiones La Previa S.A.C.");
    expect(dato("RUC")).toHaveTextContent("20131312955");
    expect(dato("Dirección")).toHaveTextContent("Av. América Sur 1234, Víctor Larco Herrera, Trujillo, La Libertad");
  });

  it("muestra legible una dirección guardada en mayúsculas", () => {
    const local = { ...clubDePrueba().local!, direccion: "AV. HONORIO DELGADO MZ Q LT 10, Trujillo, Trujillo, La Libertad" };
    render(<IdentidadDelLocal local={local} />);

    expect(dato("Dirección")).toHaveTextContent("Av. Honorio Delgado Mz Q Lt 10, Trujillo, La Libertad");
  });

  it("sin datos guardados dice que se configuran en administración", () => {
    render(<IdentidadDelLocal local={null} />);

    expect(screen.getByText("Razón social, RUC y dirección: se configuran en administración")).toBeInTheDocument();
  });
});
