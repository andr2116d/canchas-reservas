import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { clubDePrueba } from "../../../test/compartido/club/club-de-prueba";
import { IdentidadDelLocal } from "./identidad-del-local";

describe("IdentidadDelLocal", () => {
  it("da la razón social, el RUC y la dirección del local", () => {
    render(<IdentidadDelLocal local={clubDePrueba().local} />);

    expect(screen.getByText(/Inversiones La Previa S\.A\.C\. · RUC 20131312955 · Av\. América Sur 1234/)).toBeInTheDocument();
  });

  it("sin datos guardados dice que se configuran en administración", () => {
    render(<IdentidadDelLocal local={null} />);

    expect(screen.getByText("Razón social, RUC y dirección: se configuran en administración")).toBeInTheDocument();
  });
});
