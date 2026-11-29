import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { VigenciaDeVersion } from "./vigencia-de-version";

describe("VigenciaDeVersion", () => {
  it("dice desde cuándo rige y quién la guardó", () => {
    render(<VigenciaDeVersion vigente={{ guardadaEn: "2026-11-28T15:10:00.000Z", guardadaPor: "Valeria León" }} sinVersion="Sin guardar." />);

    expect(screen.getByText(/Vigente desde/)).toHaveTextContent("por Valeria León");
    expect(screen.getByText(/Vigente desde/).querySelector("time")).toHaveAttribute("dateTime", "2026-11-28T15:10:00.000Z");
  });

  it("enlaza a los cambios de su categoría en el historial", () => {
    render(<VigenciaDeVersion vigente={{ guardadaEn: "2026-11-28T15:10:00.000Z", guardadaPor: "Valeria León" }} sinVersion="Sin guardar." categoria="PLAZO_DE_PAGO" />);

    expect(screen.getByRole("link", { name: "Ver cambios" })).toHaveAttribute("href", "/administracion/historial?categoria=PLAZO_DE_PAGO");
  });

  it("sin versión guardada no hay cambios que ver", () => {
    render(<VigenciaDeVersion sinVersion="Sin guardar." categoria="ADELANTO" />);

    expect(screen.queryByRole("link", { name: "Ver cambios" })).not.toBeInTheDocument();
  });

  it("sin versión resalta lo que falta", () => {
    render(<VigenciaDeVersion sinVersion="Todavía no hay horario guardado." />);

    expect(screen.getByText("Todavía no hay horario guardado.")).toHaveClass("text-error");
  });

  it("sin versión y con un valor por defecto lo dice sin alarmar", () => {
    render(<VigenciaDeVersion vigente={null} sinVersion="Rige el plazo por defecto." falta={false} />);

    expect(screen.getByText("Rige el plazo por defecto.")).not.toHaveClass("text-error");
  });
});
