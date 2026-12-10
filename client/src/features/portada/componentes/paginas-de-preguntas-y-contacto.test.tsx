import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clubDePrueba } from "../../../../test/compartido/club/club-de-prueba";
import { PaginaDeContacto } from "./pagina-de-contacto";
import { PaginaDePreguntas } from "./pagina-de-preguntas";

vi.mock("next/image", () => ({ default: () => null }));

const club = clubDePrueba();

describe("PaginaDePreguntas", () => {
  afterEach(cleanup);

  it("ordena las preguntas por temas, con un índice que lleva a cada uno", () => {
    render(<PaginaDePreguntas club={club} />);

    const indice = screen.getByRole("navigation", { name: "Temas" });
    expect(within(indice).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["#reservar", "#pagar", "#cancelar", "#el-dia-del-partido", "#canchas-y-material", "#tu-cuenta", "#reclamos"]);
    expect(within(screen.getByRole("region", { name: "Pagar" })).getByText("¿Cómo pago?")).toBeInTheDocument();
  });

  it("explica por qué los montos terminan en 0 y que el redondeo es a favor del jugador", () => {
    render(<PaginaDePreguntas club={club} />);

    const pagar = screen.getByRole("region", { name: "Pagar" });
    expect(within(pagar).getByText("¿Por qué los montos terminan en 0?")).toBeInTheDocument();
    expect(within(pagar).getByText(/no hay monedas de 1 ni de 5 céntimos/)).toHaveTextContent("en efectivo, un saldo de S/ 29.75 se paga con S/ 29.70");
  });

  it("responde con las reglas que guardó administración: plazo, adelanto, llegada, cancelación y material", () => {
    render(<PaginaDePreguntas club={{ ...club, minutosParaPagar: 20, llegada: { minutosAntes: 20, minutosDespues: 10 } }} />);

    expect(screen.getByText(/tienes 20 min para pagar el adelanto o el total/)).toBeInTheDocument();
    expect(screen.getByText(/el adelanto \(el 50 % del turno\)/)).toBeInTheDocument();
    expect(screen.getByText(/desde 20 min antes hasta 10 min después del inicio/)).toBeInTheDocument();
    expect(screen.getByRole("table")).toHaveTextContent("24 horas antes o más");
    expect(screen.getByText("Balón")).toBeInTheDocument();
  });

  it("lleva al Libro de Reclamaciones y a su seguimiento", () => {
    render(<PaginaDePreguntas club={club} />);

    const reclamos = screen.getByRole("region", { name: "Reclamos" });
    expect(within(reclamos).getByRole("link", { name: "Libro de Reclamaciones" })).toHaveAttribute("href", "/libro-de-reclamaciones");
    expect(within(reclamos).getByRole("link", { name: "seguimiento" })).toHaveAttribute("href", "/libro-de-reclamaciones/seguimiento");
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

    expect(within(screen.getByRole("region", { name: "Llámanos o escríbenos" })).getAllByText("Se configura en administración")).toHaveLength(3);
    expect(screen.getByText("Pronto publicaremos nuestro horario.")).toBeInTheDocument();
  });
});
