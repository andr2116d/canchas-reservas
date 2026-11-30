import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { analizarContrasena } from "@/compartido/formulario/seguridad-de-contrasena";
import { cambiarConEnlace } from "../servicios/recuperacion.api";
import { FormularioDeRestablecimiento } from "./formulario-de-restablecimiento";

vi.mock("../servicios/recuperacion.api", () => ({ cambiarConEnlace: vi.fn() }));
vi.mock("@/compartido/formulario/seguridad-de-contrasena", () => ({ analizarContrasena: vi.fn() }));

const NUEVA = "golazo2026";

async function elegir(usuario: ReturnType<typeof userEvent.setup>, contrasena: string, confirmacion = contrasena) {
  await usuario.type(screen.getByLabelText(/^Contraseña nueva/), contrasena);
  await usuario.type(screen.getByLabelText(/^Confirma la contraseña/), confirmacion);
  await usuario.click(screen.getByRole("button", { name: "Cambiar contraseña" }));
}

describe("FormularioDeRestablecimiento", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(analizarContrasena).mockResolvedValue({ nivel: "buena" });
    window.location.hash = "#codigo-del-correo";
  });
  afterEach(() => {
    cleanup();
    window.location.hash = "";
  });

  it("cambia la contraseña con el código que viene después de «#» y ofrece iniciar sesión", async () => {
    vi.mocked(cambiarConEnlace).mockResolvedValue({ tipo: "cambiada" });
    const usuario = userEvent.setup();
    render(<FormularioDeRestablecimiento />);

    await elegir(usuario, NUEVA);

    expect(cambiarConEnlace).toHaveBeenCalledWith("codigo-del-correo", NUEVA);
    expect(await screen.findByRole("status")).toHaveTextContent("Cambiaste tu contraseña");
    expect(screen.getByRole("link", { name: "Iniciar sesión" })).toHaveAttribute("href", "/iniciar-sesion");
  });

  it("muestra el indicador de seguridad mientras se escribe", async () => {
    const usuario = userEvent.setup();
    render(<FormularioDeRestablecimiento />);

    await usuario.type(screen.getByLabelText(/^Contraseña nueva/), NUEVA);

    expect(await screen.findByRole("status")).toHaveTextContent("Seguridad de la contraseña: Buena");
  });

  it.each([
    ["corta", "abc1", "La contraseña debe tener al menos 8 caracteres."],
    ["sin número", "sinnumeros", "La contraseña debe incluir al menos un número."],
  ])("una contraseña %s se marca junto al campo y no se envía", async (_caso, contrasena, mensaje) => {
    const usuario = userEvent.setup();
    render(<FormularioDeRestablecimiento />);

    await elegir(usuario, contrasena);

    expect(await screen.findByText(mensaje)).toBeInTheDocument();
    expect(cambiarConEnlace).not.toHaveBeenCalled();
  });

  it("pide que las dos contraseñas coincidan", async () => {
    const usuario = userEvent.setup();
    render(<FormularioDeRestablecimiento />);

    await elegir(usuario, NUEVA, "otra2026xx");

    expect(await screen.findByText("Las contraseñas deben coincidir.")).toBeInTheDocument();
    expect(cambiarConEnlace).not.toHaveBeenCalled();
  });

  it("si el enlace venció, ya se usó o lo reemplazó otro, no deja cambiar nada y ofrece pedir uno nuevo", async () => {
    vi.mocked(cambiarConEnlace).mockResolvedValue({ tipo: "enlace-invalido", mensaje: "Este enlace ya no sirve. Pide uno nuevo." });
    const usuario = userEvent.setup();
    render(<FormularioDeRestablecimiento />);

    await elegir(usuario, NUEVA);

    expect(await screen.findByRole("alert")).toHaveTextContent("Este enlace ya no sirve. Pide uno nuevo.");
    expect(screen.getByRole("link", { name: "Pedir un enlace nuevo" })).toHaveAttribute("href", "/recuperar-contrasena");
    expect(screen.queryByLabelText(/^Contraseña nueva/)).not.toBeInTheDocument();
  });

  it("sin código en la dirección, el enlace no sirve y ni siquiera muestra el formulario", () => {
    window.location.hash = "";

    render(<FormularioDeRestablecimiento />);

    expect(screen.getByRole("alert")).toHaveTextContent("Este enlace ya no sirve. Pide uno nuevo.");
    expect(screen.queryByLabelText(/^Contraseña nueva/)).not.toBeInTheDocument();
  });

  it("si el server rechaza la contraseña, la marca junto al campo y deja reintentar", async () => {
    vi.mocked(cambiarConEnlace).mockResolvedValue({
      tipo: "datos-rechazados",
      errores: { contrasena: "La contraseña debe incluir al menos un número." },
    });
    const usuario = userEvent.setup();
    render(<FormularioDeRestablecimiento />);

    await elegir(usuario, NUEVA);

    expect(await screen.findByText("La contraseña debe incluir al menos un número.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Contraseña nueva/)).toBeInTheDocument();
  });
});
