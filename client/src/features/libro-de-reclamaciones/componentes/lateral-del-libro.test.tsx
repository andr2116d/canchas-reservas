import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LateralDelLibro } from "./lateral-del-libro";

describe("LateralDelLibro", () => {
  it("dice en qué horario de oficina se atienden y responden los reclamos", () => {
    render(<LateralDelLibro horarioDeOficina={{ dias: ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES"], abre: "08:00", cierra: "16:00" }} />);

    expect(screen.getByText("Atención en horario de oficina").nextElementSibling).toHaveTextContent("Lunes a viernes, de 08:00 a 16:00.");
  });

  it("sin horario guardado no lo inventa", () => {
    render(<LateralDelLibro horarioDeOficina={null} />);

    expect(screen.queryByText("Atención en horario de oficina")).not.toBeInTheDocument();
    expect(screen.getByText("Respuesta en 15 días hábiles")).toBeInTheDocument();
  });
});
