import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { escribirElDni } from "../pruebas/pantalla-de-registro";
import { RegistroEnVentana } from "./registro-en-ventana";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("../servicios/registro.api", () => ({ registrarJugador: vi.fn() }));
vi.mock("../servicios/consulta-de-dni.api", () => ({ consultarDni: vi.fn().mockResolvedValue({ tipo: "no-disponible" }) }));
vi.mock("@/compartido/desafio/desafio-anti-bots", () => import("../../../../test/compartido/desafio/desafio-anti-bots-de-prueba"));

describe("RegistroEnVentana", () => {
  beforeEach(() => window.history.replaceState({}, "", "/registro?cancha=4&fecha=2026-12-03&desde=20%3A00"));

  it("la ficha del costado se llena con el nombre y el dorsal mientras se escribe", async () => {
    const usuario = userEvent.setup();
    render(<RegistroEnVentana dominioCorporativo="laprevia.pe" lateral={<p>Te fichamos.</p>} />);

    await escribirElDni(usuario);
    await usuario.type(screen.getByLabelText(/^Nombres/), "Lucía");
    await usuario.type(screen.getByLabelText(/^Dorsal/), "10");

    expect(screen.getByTestId("ficha-nombres")).toHaveTextContent("Lucía");
    expect(screen.getByTestId("ficha-dorsal")).toHaveTextContent("10");
    expect(screen.getByRole("complementary")).toHaveTextContent("Te fichamos.");
  });

  it("volver a iniciar sesión conserva el turno elegido", () => {
    render(<RegistroEnVentana dominioCorporativo="laprevia.pe" lateral={null} />);

    expect(screen.getByRole("link", { name: "Inicia sesión" })).toHaveAttribute("href", "/iniciar-sesion?cancha=4&fecha=2026-12-03&desde=20%3A00");
  });
});
