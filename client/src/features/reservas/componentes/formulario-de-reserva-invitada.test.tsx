import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { enviarJson } from "@/compartido/api/enviar-json";
import { FormularioDeReservaInvitada } from "./formulario-de-reserva-invitada";

const empujar = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: empujar }) }));
vi.mock("@/compartido/desafio/desafio-anti-bots", () => ({
  DesafioAntiBots: () => <input type="hidden" name="altcha" value="solucion" />,
}));
vi.mock("@/compartido/api/enviar-json", () => ({ enviarJson: vi.fn() }));

const PEDIDO = {
  canchaId: 1,
  fecha: "2026-12-12",
  desde: "19:00",
  precio: "80.00",
  adelanto: "40.00",
  adicionales: [] as number[],
};

beforeEach(() => vi.resetAllMocks());

describe("FormularioDeReservaInvitada", () => {
  it("verifica el correo antes de pedir los datos y el consentimiento para separar", async () => {
    vi.mocked(enviarJson)
      .mockResolvedValueOnce({ tipo: "aceptado", cuerpo: { id: "solicitud" } })
      .mockResolvedValueOnce({ tipo: "aceptado", cuerpo: undefined })
      .mockResolvedValueOnce({ tipo: "aceptado", cuerpo: { codigo: "INV123", estado: "PENDIENTE_DE_PAGO", venceEn: "2026-12-12T19:15:00Z" } });
    const persona = userEvent.setup();
    render(<FormularioDeReservaInvitada pedido={PEDIDO} recargar={vi.fn()} dominio="laprevia.pe" />);

    expect(screen.queryByLabelText(/Nombres/)).toBeNull();
    await persona.type(screen.getByLabelText(/^Correo/), "ana@example.test");
    await persona.click(screen.getByRole("button", { name: "Enviar código" }));
    await persona.type(await screen.findByLabelText(/^Código de seis dígitos/), "012345");
    await persona.click(screen.getByRole("button", { name: "Verificar correo" }));

    expect(await screen.findByLabelText(/^Nombres/)).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /Acepto/ })).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Separar y pasar al pago" })).toBeDisabled();

    await persona.type(screen.getByLabelText(/^Nombres/), "Ana");
    await persona.type(screen.getByLabelText(/^Apellidos/), "Ramos Vega");
    await persona.type(screen.getByLabelText(/^Fecha de nacimiento/), "14/05/1993");
    await persona.type(screen.getByLabelText(/^Celular/), "921345678");
    await persona.click(screen.getByRole("checkbox", { name: /Acepto/ }));
    await persona.click(screen.getByRole("button", { name: "Separar y pasar al pago" }));

    expect(empujar).toHaveBeenCalledWith("/reserva-invitada/INV123");
  });

  it("rechaza un correo del dominio corporativo antes de pedir el código", async () => {
    const persona = userEvent.setup();
    render(<FormularioDeReservaInvitada pedido={PEDIDO} recargar={vi.fn()} dominio="laprevia.pe" />);

    await persona.type(screen.getByLabelText(/^Correo/), "recepcion@laprevia.pe");
    await persona.click(screen.getByRole("button", { name: "Enviar código" }));

    expect(screen.getByText(/laprevia\.pe/)).toBeInTheDocument();
    expect(enviarJson).not.toHaveBeenCalled();
  });

  it("muestra el error si el código de verificación no coincide", async () => {
    vi.mocked(enviarJson)
      .mockResolvedValueOnce({ tipo: "aceptado", cuerpo: { id: "solicitud" } })
      .mockResolvedValueOnce({ tipo: "rechazado", estado: 400, mensaje: "Revisa los datos.", errores: { codigo: "El código no es válido o venció." } });
    const persona = userEvent.setup();
    render(<FormularioDeReservaInvitada pedido={PEDIDO} recargar={vi.fn()} />);

    await persona.type(screen.getByLabelText(/^Correo/), "ana@example.test");
    await persona.click(screen.getByRole("button", { name: "Enviar código" }));
    await persona.type(await screen.findByLabelText(/^Código de seis dígitos/), "999999");
    await persona.click(screen.getByRole("button", { name: "Verificar correo" }));

    expect(await screen.findByText("El código no es válido o venció.")).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Nombres/)).toBeNull();
  });
});
