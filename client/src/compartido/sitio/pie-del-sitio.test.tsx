import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PieDelSitio } from "./pie-del-sitio";

vi.mock("@/compartido/sesion/sesion.servidor", () => ({ sesionDeLaVisita: vi.fn() }));

describe("PieDelSitio", () => {
  it("agrupa los enlaces bajo nombres que se entienden: el club, la cuenta y lo legal", () => {
    render(<PieDelSitio identidad={null} />);

    expect(screen.getAllByRole("heading", { level: 2 }).map((titulo) => titulo.textContent)).toEqual(["El club", "Tu cuenta", "Legal", "Pagas con"]);
  });

  it("lleva una sola vez a ingresar: el personal entra por la misma página", async () => {
    render(<PieDelSitio identidad={null} />);

    expect(await screen.findAllByRole("link", { name: "Ingresar" })).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "Acceso del personal" })).not.toBeInTheDocument();
  });

  it("dice con qué se paga junto a los logos", () => {
    render(<PieDelSitio identidad={null} />);

    const pagos = screen.getByRole("heading", { name: "Pagas con" }).parentElement;
    expect(pagos).toContainElement(screen.getByRole("list", { name: "Medios de pago aceptados" }));
  });
});
