import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pedirRecuperacion } from "../servicios/recuperacion.api";
import { FormularioDeRecuperacion } from "./formulario-de-recuperacion";

vi.mock("../servicios/recuperacion.api", () => ({ pedirRecuperacion: vi.fn() }));

const MENSAJE =
  "Si el correo está registrado, te enviamos un enlace para cambiar tu contraseña. Revisa también la carpeta de spam.";

describe("FormularioDeRecuperacion", () => {
  beforeEach(() => vi.resetAllMocks());
  afterEach(cleanup);

  it("envía el correo escrito y muestra el mensaje que responde el server", async () => {
    vi.mocked(pedirRecuperacion).mockResolvedValue({ tipo: "recibido", mensaje: MENSAJE });
    const usuario = userEvent.setup();
    render(<FormularioDeRecuperacion />);

    await usuario.type(screen.getByLabelText(/^Correo/), "  valeria@gmail.com ");
    await usuario.click(screen.getByRole("button", { name: "Enviar enlace" }));

    expect(pedirRecuperacion).toHaveBeenCalledWith("valeria@gmail.com");
    expect(await screen.findByRole("status")).toHaveTextContent(MENSAJE);
    expect(screen.queryByLabelText(/^Correo/)).not.toBeInTheDocument();
  });

  it("si ya no usa ese correo, le dice que se acerque a recepción con su documento", () => {
    render(<FormularioDeRecuperacion />);

    expect(screen.getByText(/Acércate a recepción con tu documento/)).toBeInTheDocument();
  });

  it("muestra el error si no se pudo pedir, por ejemplo por demasiados intentos", async () => {
    vi.mocked(pedirRecuperacion).mockResolvedValue({
      tipo: "error",
      mensaje: "Hubo demasiados intentos. Espera un momento y vuelve a intentarlo.",
    });
    const usuario = userEvent.setup();
    render(<FormularioDeRecuperacion />);

    await usuario.type(screen.getByLabelText(/^Correo/), "valeria@gmail.com");
    await usuario.click(screen.getByRole("button", { name: "Enviar enlace" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Hubo demasiados intentos");
    expect(screen.getByLabelText(/^Correo/)).toBeInTheDocument();
  });

  it("ofrece volver a iniciar sesión", () => {
    render(<FormularioDeRecuperacion />);

    expect(screen.getByRole("link", { name: "Volver a iniciar sesión" })).toHaveAttribute("href", "/iniciar-sesion");
  });
});
