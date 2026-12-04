import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CredencialDelPago } from "../../hooks/use-pago-en-linea";
import { crearTokenDeYape } from "../../servicios/culqi.api";
import { FormularioDeYape } from "./formulario-de-yape";

vi.mock("../../servicios/culqi.api", () => ({ crearTokenDeYape: vi.fn() }));

function mostrar() {
  let credencial: Promise<CredencialDelPago> | undefined;
  const alPagar = vi.fn((obtener: () => Promise<CredencialDelPago>) => {
    credencial = obtener();
    return credencial.then(() => undefined);
  });
  render(<FormularioDeYape llavePublica="pk_test_publica" monto="25.50" enviando={false} alPagar={alPagar} />);
  return { usuario: userEvent.setup(), alPagar, credencial: () => credencial };
}

describe("FormularioDeYape", () => {
  beforeEach(() => vi.resetAllMocks());

  it("pide el celular de 9 dígitos y el código de aprobación de 6", async () => {
    const { usuario, alPagar } = mostrar();
    await usuario.type(screen.getByLabelText(/^Celular de tu Yape/), "81234");
    await usuario.type(screen.getByLabelText(/^Código de aprobación/), "12a3");

    await usuario.click(screen.getByRole("button", { name: "Pagar S/ 25.50 con Yape" }));

    expect(screen.getByLabelText(/^Celular de tu Yape/)).toHaveAccessibleDescription("Ingresa el celular de tu Yape: 9 dígitos que empiezan con 9.");
    expect(screen.getByLabelText(/^Código de aprobación/)).toHaveValue("123");
    expect(alPagar).not.toHaveBeenCalled();
  });

  it("crea el token de Yape por el monto exacto de este pago y borra el código usado", async () => {
    vi.mocked(crearTokenDeYape).mockResolvedValue({ tipo: "token", id: "ype_test_1" });
    const { usuario, credencial } = mostrar();
    await usuario.type(screen.getByLabelText(/^Celular de tu Yape/), "900000001");
    await usuario.type(screen.getByLabelText(/^Código de aprobación/), "123456");

    await usuario.click(screen.getByRole("button", { name: "Pagar S/ 25.50 con Yape" }));

    await expect(credencial()).resolves.toEqual({ tipo: "token", token: "ype_test_1" });
    expect(crearTokenDeYape).toHaveBeenCalledWith("pk_test_publica", { celular: "900000001", codigo: "123456", monto: "25.50" });
    expect(screen.getByLabelText(/^Código de aprobación/)).toHaveValue("");
    expect(screen.getByLabelText(/^Celular de tu Yape/)).toHaveValue("900000001");
  });
});
