import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BarraDePlazo, diasHabilesQueQuedan, nivelPorDiasRestantes } from "./barra-de-plazo";

describe("BarraDePlazo", () => {
  it.each([
    [10, "a-tiempo"],
    [3, "por-vencer"],
    [0, "por-vencer"],
    [-1, "vencido"],
  ] as const)("con %i días hábiles el plazo está %s", (quedan, nivel) => {
    expect(nivelPorDiasRestantes(quedan)).toBe(nivel);
  });

  it.each([
    [0, "Vence hoy"],
    [1, "Quedan 1 día hábil"],
    [5, "Quedan 5 días hábiles"],
  ])("con %i días hábiles dice «%s»", (quedan, texto) => {
    expect(diasHabilesQueQuedan(quedan)).toBe(texto);
  });

  it("muestra el texto con el color de su nivel", () => {
    render(<BarraDePlazo texto="Quedan 2 días hábiles" nivel="por-vencer" usados={13} total={15} />);

    expect(screen.getByText("Quedan 2 días hábiles")).toHaveClass("text-[#7a4d00]");
  });
});
