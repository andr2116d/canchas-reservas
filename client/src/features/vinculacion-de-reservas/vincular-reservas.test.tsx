import { describe, expect, it, vi } from "vitest";

import { fireEvent, render, screen } from "@testing-library/react";
import { enviarJson } from "@/compartido/api/enviar-json";
import { VincularReservas } from "./vincular-reservas";

vi.mock("@/compartido/api/enviar-json", () => ({ enviarJson: vi.fn() }));

describe("Vincular reservas", () => {
  it("muestra cómo verificar el documento sin mostrar datos de una ficha", async () => {
    vi.mocked(enviarJson)
      .mockResolvedValueOnce({ tipo: "aceptado", cuerpo: {
        estado: "POR_VERIFICAR", sugerir: false, usarWhatsapp: false, usarCorreo: false,
      } })
      .mockResolvedValueOnce({ tipo: "aceptado", cuerpo: { clave: "AABBCCDD00112233" } });
    render(<VincularReservas />);

    fireEvent.click(await screen.findByRole("button", { name: "Generar clave para recepción" }));

    expect(await screen.findByText("AABBCCDD00112233")).toBeVisible();
    expect(screen.getByText(/documento físico/i)).toBeVisible();
    expect(screen.queryByLabelText(/celular de la reserva/i)).not.toBeInTheDocument();
  });

  it("permite elegir el correo de respaldo, ingresar el código y volver a Mis reservas", async () => {
    vi.mocked(enviarJson)
      .mockResolvedValueOnce({ tipo: "aceptado", cuerpo: {
        estado: "POR_CODIGO", sugerir: false, usarWhatsapp: true, usarCorreo: true,
      } })
      .mockResolvedValueOnce({ tipo: "aceptado", cuerpo: undefined })
      .mockResolvedValueOnce({ tipo: "aceptado", cuerpo: undefined });
    render(<VincularReservas />);

    fireEvent.click(await screen.findByRole("button", { name: "Usar correo de respaldo" }));
    fireEvent.change(screen.getByLabelText("Correo de la reserva"), { target: { value: "antes@example.test" } });
    fireEvent.submit(screen.getByRole("form", { name: "Pedir código" }));
    fireEvent.change(await screen.findByLabelText("Código de seis dígitos"), { target: { value: "000121" } });
    fireEvent.submit(screen.getByRole("form", { name: "Confirmar código" }));

    expect(await screen.findByRole("link", { name: "Ver mis reservas" })).toHaveAttribute("href", "/inicio/mis-reservas");
    expect(enviarJson).toHaveBeenCalledWith("/api/vinculaciones-de-reservas/codigos", "POST", {
      canal: "CORREO", contacto: "antes@example.test",
    });
  });
});
