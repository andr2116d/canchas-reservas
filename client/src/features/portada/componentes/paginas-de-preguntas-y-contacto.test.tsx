import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clubDePrueba } from "../../../../test/compartido/club/club-de-prueba";
import { PaginaDeContacto } from "./pagina-de-contacto";
import { PaginaDePreguntas } from "./pagina-de-preguntas";

vi.mock("next/image", () => ({ default: () => null }));

const club = clubDePrueba();

describe("PaginaDePreguntas", () => {
  afterEach(cleanup);

  it("da los pasos para reservar y las preguntas, con cómo se paga", () => {
    render(<PaginaDePreguntas club={club} />);

    const pasos = screen.getByRole("region", { name: "Cómo reservar" });
    expect(within(pasos).getAllByRole("listitem")).toHaveLength(4);
    expect(screen.getByText("¿Cómo pago?")).toBeInTheDocument();
    expect(screen.getByText(/con tarjeta, Yape o QR desde Yape, Plin/)).toBeInTheDocument();
  });
});

describe("PaginaDeContacto", () => {
  afterEach(cleanup);

  it("separa los datos para llamar o escribir, el horario y la invitación a reservar", () => {
    render(<PaginaDeContacto club={club} />);

    const datos = screen.getByRole("region", { name: "Llámanos o escríbenos" });
    expect(within(datos).getByRole("link", { name: "987 654 321" })).toHaveAttribute("href", "tel:+51987654321");
    const horario = screen.getByRole("region", { name: "Horario de atención" });
    expect(within(horario).getByText("Lunes").nextSibling).toHaveTextContent("08:00 – 23:00");
    expect(screen.getByRole("link", { name: "Ver turnos libres" })).toHaveAttribute("href", "/reservar");
  });

  it("sin datos del local ni horario dice qué falta, sin inventarlo", () => {
    render(<PaginaDeContacto club={{ local: null, horario: null }} />);

    expect(screen.getAllByText("Se configura en administración")).toHaveLength(3);
    expect(screen.getByText("Pronto publicaremos nuestro horario.")).toBeInTheDocument();
  });
});
