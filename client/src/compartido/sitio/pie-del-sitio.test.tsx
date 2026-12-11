import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MediosDePago } from "@/compartido/ui/medios-de-pago";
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

  it("dice con qué se paga junto a los logos y omite QR si llega desactivado", () => {
    render(<PieDelSitio identidad={null} medios={<MediosDePago conQr={false} />} />);

    const pagos = screen.getByRole("heading", { name: "Pagas con" }).parentElement;
    expect(pagos).toContainElement(screen.getByRole("list", { name: "Medios de pago aceptados" }));
    expect(screen.queryByRole("img", { name: "QR" })).not.toBeInTheDocument();
  });
});
