import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { campo, mostrarRegistro } from "../pruebas/pantalla-de-registro";
import { consultarDni } from "../servicios/consulta-de-dni.api";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("../servicios/registro.api", () => ({ registrarJugador: vi.fn() }));
vi.mock("../servicios/consulta-de-dni.api", () => ({ consultarDni: vi.fn() }));
vi.mock("@/compartido/desafio/desafio-anti-bots", () => import("../../../../test/compartido/desafio/desafio-anti-bots-de-prueba"));

const consultarSimulado = vi.mocked(consultarDni);
const casillaCorregir = () => screen.getByRole("checkbox", { name: /mis nombres no son estos/i });

describe("Registro · consulta del DNI", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/registro");
    consultarSimulado.mockResolvedValue({ tipo: "encontrado", nombres: "Valeria", apellidos: "Leon Paredes" });
  });
  afterEach(() => vi.clearAllMocks());

  it("pide el DNI antes que los nombres y los deja bloqueados hasta tenerlo", () => {
    mostrarRegistro();

    const documento = campo("Número de documento");
    expect(documento.compareDocumentPosition(campo("Nombres"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(campo("Nombres")).toHaveAttribute("readonly");
    expect(campo("Apellidos")).toHaveAttribute("readonly");
    expect(screen.getByText("Escribe tu DNI y llenamos tus nombres.")).toBeVisible();
  });

  it("al completar el DNI llena los nombres y apellidos y los deja bloqueados", async () => {
    const persona = mostrarRegistro();

    await persona.type(campo("Número de documento"), "45678912");

    await waitFor(() => expect(campo("Nombres")).toHaveValue("Valeria"));
    expect(campo("Apellidos")).toHaveValue("Leon Paredes");
    expect(campo("Nombres")).toHaveAttribute("readonly");
    expect(consultarSimulado).toHaveBeenCalledWith("45678912", "desafio-resuelto");
    expect(screen.getByText(/los trajimos de tu dni/i)).toBeVisible();
  });

  it("la casilla para corregirlos desbloquea los nombres", async () => {
    const persona = mostrarRegistro();
    await persona.type(campo("Número de documento"), "45678912");
    await waitFor(() => expect(campo("Nombres")).toHaveValue("Valeria"));

    await persona.click(casillaCorregir());
    await persona.clear(campo("Apellidos"));
    await persona.type(campo("Apellidos"), "León Paredes");

    expect(campo("Apellidos")).not.toHaveAttribute("readonly");
    expect(campo("Apellidos")).toHaveValue("León Paredes");
  });

  it("si no encuentra el DNI, los nombres se escriben a mano", async () => {
    consultarSimulado.mockResolvedValue({ tipo: "no-encontrado" });
    const persona = mostrarRegistro();

    await persona.type(campo("Número de documento"), "45678912");

    expect(await screen.findByText(/no encontramos tu dni/i)).toBeVisible();
    expect(campo("Nombres")).not.toHaveAttribute("readonly");
    expect(campo("Nombres")).toHaveValue("");
  });

  it("si la búsqueda no está disponible, también se escriben a mano", async () => {
    consultarSimulado.mockResolvedValue({ tipo: "no-disponible" });
    const persona = mostrarRegistro();

    await persona.type(campo("Número de documento"), "45678912");

    expect(await screen.findByText(/no pudimos buscar tu dni ahora/i)).toBeVisible();
    expect(campo("Apellidos")).not.toHaveAttribute("readonly");
  });

  it("con carné de extranjería no busca y los nombres se escriben a mano", async () => {
    const persona = mostrarRegistro();

    await persona.click(screen.getByRole("radio", { name: "Carné de extranjería" }));
    await persona.type(campo("Número de documento"), "001234567");

    expect(campo("Nombres")).not.toHaveAttribute("readonly");
    expect(consultarSimulado).not.toHaveBeenCalled();
  });

  it("avisa en el documento si el DNI ya tiene una cuenta", async () => {
    consultarSimulado.mockResolvedValue({ tipo: "con-cuenta" });
    const persona = mostrarRegistro();

    await persona.type(campo("Número de documento"), "45678912");

    expect(await screen.findByText("Ya existe una cuenta con este documento.")).toBeVisible();
    expect(campo("Número de documento")).toHaveAttribute("aria-invalid", "true");
    expect(campo("Nombres")).toHaveAttribute("readonly");
  });

  it("al cambiar el DNI borra los nombres que trajo el anterior", async () => {
    const persona = mostrarRegistro();
    await persona.type(campo("Número de documento"), "45678912");
    await waitFor(() => expect(campo("Nombres")).toHaveValue("Valeria"));

    await persona.type(campo("Número de documento"), "{Backspace}");

    expect(campo("Nombres")).toHaveValue("");
    expect(campo("Nombres")).toHaveAttribute("readonly");
  });

  it("dice que recepción valida la cuenta con el documento en el primer check-in", () => {
    mostrarRegistro();

    expect(screen.getByText("Tu cuenta se valida en el local.")).toBeVisible();
    expect(screen.getByText(/la primera vez que vengas a jugar, muestra tu dni en recepción/i)).toBeVisible();
  });

  it("los nombres bloqueados dicen que se llenan con el DNI", () => {
    mostrarRegistro();

    expect(campo("Nombres")).toHaveAttribute("placeholder", "Se llenan con tu DNI");
  });
});
