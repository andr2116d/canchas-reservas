import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IngresoEnVentana } from "./ingreso-en-ventana";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("next/image", () => ({ default: () => null }));

describe("IngresoEnVentana", () => {
  beforeEach(() => window.history.replaceState({}, "", "/iniciar-sesion?cancha=4&fecha=2026-12-03&desde=20%3A00"));

  it("muestra el formulario de acceso junto a lo que le pasan al costado", () => {
    render(<IngresoEnVentana lateral={<p>Cancha 4 · 20:00</p>} />);

    expect(screen.getByRole("heading", { name: "Inicia sesión" })).toBeInTheDocument();
    expect(screen.getByLabelText(/^Correo/)).toBeInTheDocument();
    expect(screen.getByRole("complementary")).toHaveTextContent("Cancha 4 · 20:00");
  });

  it("pasar a crear la cuenta conserva el turno elegido y ofrece continuar sin cuenta", () => {
    render(<IngresoEnVentana lateral={null} />);

    expect(screen.getByRole("link", { name: "Crea tu cuenta de jugador" })).toHaveAttribute("href", "/registro?cancha=4&fecha=2026-12-03&desde=20%3A00");
    expect(screen.getByRole("link", { name: "Continuar sin crear cuenta" })).toHaveAttribute("href", "/reservar/sin-cuenta?cancha=4&fecha=2026-12-03&desde=20%3A00");
  });

  it("sin turno en la dirección no ofrece continuar sin cuenta", () => {
    window.history.replaceState({}, "", "/iniciar-sesion");
    render(<IngresoEnVentana lateral={null} />);

    expect(screen.queryByRole("link", { name: "Continuar sin crear cuenta" })).not.toBeInTheDocument();
  });
});
