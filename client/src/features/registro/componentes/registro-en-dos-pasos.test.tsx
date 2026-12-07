import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { campo, escribirElDni, llenarPasoDelJugador, mostrarRegistro } from "../pruebas/pantalla-de-registro";
import { consultarDni } from "../servicios/consulta-de-dni.api";
import { registrarJugador } from "../servicios/registro.api";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("../servicios/registro.api", () => ({ registrarJugador: vi.fn() }));
vi.mock("../servicios/consulta-de-dni.api", () => ({ consultarDni: vi.fn() }));
vi.mock("@/compartido/desafio/desafio-anti-bots", () => import("../../../../test/compartido/desafio/desafio-anti-bots-de-prueba"));

const consultarSimulado = vi.mocked(consultarDni);
const continuar = () => screen.getByRole("button", { name: "Continuar" });

describe("Registro en dos pasos", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/registro");
    consultarSimulado.mockResolvedValue({ tipo: "no-disponible" });
  });
  afterEach(() => vi.clearAllMocks());

  it("empieza por quién juega y deja el contacto y la firma para el paso 2", () => {
    mostrarRegistro();

    expect(screen.getByRole("heading", { name: "Quién juega" })).toBeVisible();
    expect(screen.getByText("Paso 1 de 2")).toBeInTheDocument();
    expect(campo("Celular")).not.toBeVisible();
    expect(screen.queryByRole("button", { name: "Crear mi cuenta" })).not.toBeInTheDocument();
  });

  it("no avanza con el paso 1 incompleto y señala lo que falta", async () => {
    const persona = mostrarRegistro();
    await escribirElDni(persona);

    await persona.click(continuar());

    expect(campo("Nombres")).toHaveAccessibleDescription("Ingresa tus nombres.");
    expect(campo("Celular")).not.toBeVisible();
  });

  it("con el paso 1 completo pasa al contacto y la firma, y «Atrás» vuelve sin perder nada", async () => {
    const persona = mostrarRegistro();
    await llenarPasoDelJugador(persona);

    await persona.click(continuar());

    expect(screen.getByRole("heading", { name: "Contacto y acceso" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Firma tu ficha" })).toBeVisible();
    expect(screen.getByText("Paso 2 de 2")).toBeInTheDocument();
    await persona.click(screen.getByRole("button", { name: "Atrás" }));
    expect(campo("Nombres")).toHaveValue("Valeria");
    expect(campo("Número de documento")).toHaveValue("45678912");
  });

  it("no avanza si el DNI ya tiene una cuenta", async () => {
    consultarSimulado.mockResolvedValue({ tipo: "con-cuenta" });
    const persona = mostrarRegistro();
    await persona.type(campo("Número de documento"), "45678912");
    await screen.findByText("Ya existe una cuenta con este documento.");

    await persona.click(continuar());

    expect(screen.getByRole("heading", { name: "Quién juega" })).toBeVisible();
    expect(campo("Número de documento")).toHaveAccessibleDescription("Ya existe una cuenta con este documento.");
  });

  it("si el server rechaza un dato del paso 1, vuelve a ese paso con el error", async () => {
    vi.mocked(registrarJugador).mockResolvedValue({
      tipo: "datos-rechazados",
      errores: { numeroDocumento: "Ya existe una cuenta con este documento." },
    });
    const persona = mostrarRegistro();
    await llenarPasoDelJugador(persona);
    await persona.click(continuar());
    await persona.type(campo("Celular"), "987654321");
    await persona.type(campo("Correo"), "valeria@gmail.com");
    await persona.type(campo("Contraseña"), "pichanga10");
    await persona.click(screen.getByRole("checkbox", { name: /acepto los términos/i }));

    await persona.click(screen.getByRole("button", { name: "Crear mi cuenta" }));

    await waitFor(() => expect(screen.getByRole("heading", { name: "Quién juega" })).toBeVisible());
    expect(campo("Número de documento")).toHaveAccessibleDescription("Ya existe una cuenta con este documento.");
  });
});
