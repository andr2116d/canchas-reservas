import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CredencialDelPago } from "../../hooks/use-pago-en-linea";
import { crearTokenDeTarjeta } from "../../servicios/culqi.api";
import { huellaDelDispositivo } from "../../servicios/verificacion-del-banco";
import { FormularioDeTarjeta } from "./formulario-de-tarjeta";

vi.mock("../../servicios/culqi.api", () => ({ crearTokenDeTarjeta: vi.fn() }));
vi.mock("../../servicios/verificacion-del-banco", () => ({ huellaDelDispositivo: vi.fn() }));

function mostrar(cambios: { enviando?: boolean; verificando?: boolean } = {}) {
  let credencial: Promise<CredencialDelPago> | undefined;
  const alPagar = vi.fn((obtener: () => Promise<CredencialDelPago>) => {
    credencial = obtener();
    return credencial.then(() => undefined);
  });
  render(<FormularioDeTarjeta llavePublica="pk_test_publica" correo="ana@correo.pe" monto="40.00" enviando={false} verificando={false} alPagar={alPagar} {...cambios} />);
  return { usuario: userEvent.setup(), alPagar, credencial: () => credencial };
}

async function llenar(usuario: ReturnType<typeof userEvent.setup>, numero = "4111111111111111", vencimiento = "0930", cvv = "123") {
  await usuario.type(screen.getByLabelText(/^Número de la tarjeta/), numero);
  await usuario.type(screen.getByLabelText(/^Vence/), vencimiento);
  await usuario.type(screen.getByLabelText(/^CVV/), cvv);
}

describe("FormularioDeTarjeta", () => {
  beforeEach(() => vi.resetAllMocks());

  it("da formato al número y al vencimiento mientras se escriben", async () => {
    const { usuario } = mostrar();

    await llenar(usuario, "4111a111111111111", "0930");

    expect(screen.getByLabelText(/^Número de la tarjeta/)).toHaveValue("4111 1111 1111 1111");
    expect(screen.getByLabelText(/^Vence/)).toHaveValue("09/30");
  });

  it("los datos de la tarjeta no tienen nombre de campo: nunca viajan a La Previa", async () => {
    mostrar();

    for (const campo of [/^Número de la tarjeta/, /^Vence/, /^CVV/]) expect(screen.getByLabelText(campo)).not.toHaveAttribute("name");
    expect(screen.getByText(/van directo a Culqi/)).toBeInTheDocument();
  });

  it("con datos inválidos marca cada campo y no pide el token", async () => {
    const { usuario, alPagar } = mostrar();
    await llenar(usuario, "4111111111111112", "1320", "12");

    await usuario.click(screen.getByRole("button", { name: "Pagar S/ 40.00 con tarjeta" }));

    expect(screen.getByLabelText(/^Número de la tarjeta/)).toHaveAccessibleDescription("Revisa el número de la tarjeta.");
    expect(screen.getByLabelText(/^Vence/)).toHaveAccessibleDescription("Ingresa el mes y el año como en la tarjeta: MM/AA.");
    expect(screen.getByLabelText(/^CVV/)).toHaveAccessibleDescription("Ingresa los 3 dígitos del reverso.");
    expect(alPagar).not.toHaveBeenCalled();
  });

  it("crea el token en Culqi con el correo de la cuenta y la huella del dispositivo, y borra el CVV", async () => {
    vi.mocked(crearTokenDeTarjeta).mockResolvedValue({ tipo: "token", id: "tkn_test_1" });
    vi.mocked(huellaDelDispositivo).mockResolvedValue("huella-1");
    const { usuario, credencial } = mostrar();
    await llenar(usuario);

    await usuario.click(screen.getByRole("button", { name: "Pagar S/ 40.00 con tarjeta" }));

    await expect(credencial()).resolves.toEqual({ tipo: "token", token: "tkn_test_1", dispositivo: "huella-1" });
    expect(crearTokenDeTarjeta).toHaveBeenCalledWith("pk_test_publica", { numero: "4111 1111 1111 1111", vencimiento: "09/30", cvv: "123", correo: "ana@correo.pe" });
    expect(screen.getByLabelText(/^CVV/)).toHaveValue("");
  });

  it("si Culqi rechaza la tarjeta al crear el token, da su motivo sin buscar la huella", async () => {
    vi.mocked(crearTokenDeTarjeta).mockResolvedValue({ tipo: "error", mensaje: "El número de tarjeta no es válido." });
    const { usuario, credencial } = mostrar();
    await llenar(usuario);

    await usuario.click(screen.getByRole("button", { name: "Pagar S/ 40.00 con tarjeta" }));

    await expect(credencial()).resolves.toEqual({ tipo: "error", mensaje: "El número de tarjeta no es válido." });
    expect(huellaDelDispositivo).not.toHaveBeenCalled();
  });

  it("American Express pide 4 dígitos de CVV", async () => {
    const { usuario } = mostrar();

    await llenar(usuario, "378282246310005", "0930", "12345");

    expect(screen.getByLabelText(/^CVV/)).toHaveValue("1234");
  });

  it("mientras se espera al banco lo dice y no deja volver a pagar", () => {
    mostrar({ enviando: true, verificando: true });

    expect(screen.getByText("Tu banco pide confirmar la compra: sigue los pasos en su ventana.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Esperando a tu banco/ })).toBeDisabled();
  });
});
