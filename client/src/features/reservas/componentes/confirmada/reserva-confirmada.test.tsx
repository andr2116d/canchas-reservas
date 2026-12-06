import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { miReservaDePrueba } from "../../../../../test/features/reservas/mi-reserva-de-prueba";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import type { MiReserva } from "../../servicios/reservas";
import { ReservaConfirmada } from "./reserva-confirmada";

const DIRECCION = "Av. Honorio Delgado Mz Q Lt 10, Trujillo";
const MENSAJE = `Jugamos el sábado 28 de noviembre a las 19:00 en La Previa, Cancha 1. Lleguen desde las 18:30. ${DIRECCION}.`;

function mostrar(cambios: Partial<MiReserva> = {}) {
  const reserva = miReservaDePrueba({ estado: "CONFIRMADA", venceEn: null, pagado: "40.00", saldo: "40.00", acciones: ["CANCELAR"], ...cambios });
  render(<ReservaConfirmada reserva={reserva} direccion={DIRECCION} />, { wrapper: ProveedorDeAvisos });
}

describe("ReservaConfirmada", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("el pase lleva el turno, el código y lo que queda por pagar en el local", () => {
    mostrar();

    const pase = screen.getByRole("region", { name: "Tu pase" });
    expect(pase).toHaveTextContent("19:00–20:00");
    expect(pase).toHaveTextContent("Cancha 1");
    expect(within(pase).getByText("7K3Q9X")).toBeInTheDocument();
    expect(pase).toHaveTextContent("En el localS/ 40.00");
    expect(within(pase).getByRole("list", { name: "Cómo es la cancha" })).toHaveTextContent("Balón pedido");
  });

  it("si ya se pagó todo, el pase lo dice", () => {
    mostrar({ pagado: "80.00", saldo: "0.00" });

    expect(screen.getByRole("region", { name: "Tu pase" })).toHaveTextContent("En el localNada");
  });

  it("lo que sigue: el recordatorio, desde y hasta cuándo el check-in y el resto en el local", () => {
    mostrar();

    const sigue = within(screen.getByRole("region", { name: "Lo que sigue" })).getAllByRole("listitem");
    expect(sigue.map((paso) => paso.textContent)).toEqual([
      "Un día antes y 2 horas antesTe lo recordamos.",
      "De 18:30 a 19:15Haces el check-in en recepción con tu código.",
      "S/ 40.00Pagan el resto en el local.",
    ]);
  });

  it("copia el mensaje para el grupo y lo avisa", async () => {
    const escribir = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText: escribir } });
    mostrar();

    await userEvent.click(screen.getByRole("button", { name: "Copiar mensaje" }));

    expect(escribir).toHaveBeenCalledWith(MENSAJE);
    expect(await screen.findByText("Copiamos el mensaje.")).toBeInTheDocument();
  });

  it("envía el mensaje por WhatsApp si el navegador no comparte", () => {
    mostrar();

    expect(screen.getByRole("link", { name: "Enviar al grupo" })).toHaveAttribute("href", `https://wa.me/?text=${encodeURIComponent(MENSAJE)}`);
  });

  it("si el navegador comparte, abre su menú con el mensaje", async () => {
    const compartir = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, share: compartir });
    mostrar();

    await userEvent.click(screen.getByRole("link", { name: "Enviar al grupo" }));

    expect(compartir).toHaveBeenCalledWith({ text: MENSAJE });
  });
});
