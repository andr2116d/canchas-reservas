import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LogosDeTarjetas, MediosDePago } from "./medios-de-pago";

describe("MediosDePago", () => {
  it("muestra los logos de las tarjetas y Yape con su nombre para lectores de pantalla", () => {
    render(<MediosDePago />);

    const lista = screen.getByRole("list", { name: "Medios de pago aceptados" });
    for (const marca of ["Visa", "Mastercard", "American Express", "Diners Club", "Yape"]) {
      expect(lista).toContainElement(screen.getByRole("img", { name: marca }));
    }
  });

  it("los logos de las tarjetas también se muestran solos, junto a la opción de pagar con tarjeta", () => {
    render(<LogosDeTarjetas />);

    expect(screen.getAllByRole("img")).toHaveLength(4);
    expect(screen.queryByRole("img", { name: "Yape" })).not.toBeInTheDocument();
  });

  it("con QR desactivado oculta el logo de QR y mantiene tarjetas y Yape", () => {
    render(<MediosDePago conQr={false} />);

    const lista = screen.getByRole("list", { name: "Medios de pago aceptados" });
    expect(lista).toContainElement(screen.getByRole("img", { name: "Yape" }));
    expect(screen.queryByRole("img", { name: "QR" })).not.toBeInTheDocument();
  });
});
