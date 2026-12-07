import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { consultarIdentidad, validarIdentidad } from "../servicios/identidad-del-cliente.api";
import { ValidacionDeLaCuenta } from "./validacion-de-la-cuenta";

vi.mock("../servicios/identidad-del-cliente.api", () => ({ consultarIdentidad: vi.fn(), validarIdentidad: vi.fn() }));
const consultarSimulado = vi.mocked(consultarIdentidad);
const validarSimulado = vi.mocked(validarIdentidad);

const campo = (nombre: string) => screen.getByLabelText(new RegExp(`^${nombre}`));
const POR_VALIDAR = { nombres: "Valeria", apellidos: "Leon Paredes", tipoDocumento: "DNI" as const, validadaEn: null };

async function abrirValidacion() {
  const persona = userEvent.setup();
  render(<ValidacionDeLaCuenta titularId={7} />);
  await persona.click(await screen.findByRole("button", { name: "Validar con el documento" }));
  return persona;
}

describe("ValidacionDeLaCuenta", () => {
  beforeEach(() => consultarSimulado.mockResolvedValue({ tipo: "aceptado", cuerpo: POR_VALIDAR }));
  afterEach(() => vi.clearAllMocks());

  it("avisa que la cuenta falta validar y que se valida solo si vino el titular", async () => {
    render(<ValidacionDeLaCuenta titularId={7} />);

    expect(await screen.findByRole("heading", { name: "Cuenta por validar" })).toBeVisible();
    expect(screen.getByText(/si vino el titular, pídele su dni/i)).toBeVisible();
    expect(screen.getByText(/si vino otra persona con el código/i)).toBeVisible();
  });

  it("pide escribir el número y la fecha del documento físico, con los nombres para corregir", async () => {
    await abrirValidacion();

    expect(campo("Número de DNI")).toHaveValue("");
    expect(campo("Fecha de nacimiento")).toHaveValue("");
    expect(campo("Nombres")).toHaveValue("Valeria");
    expect(campo("Apellidos")).toHaveValue("Leon Paredes");
    expect(screen.queryByText("45678912")).not.toBeInTheDocument();
  });

  it("envía lo que dice el documento y muestra la cuenta validada", async () => {
    validarSimulado.mockResolvedValue({ tipo: "aceptado", cuerpo: { validadaEn: "2026-12-06T20:00:00.000Z" } });
    const persona = await abrirValidacion();

    await persona.type(campo("Número de DNI"), "45678912");
    await persona.type(campo("Fecha de nacimiento"), "14/05/1998");
    await persona.clear(campo("Apellidos"));
    await persona.type(campo("Apellidos"), "León Paredes");
    await persona.click(screen.getByRole("button", { name: "Validar cuenta" }));

    expect(validarSimulado).toHaveBeenCalledWith(7, {
      numeroDocumento: "45678912",
      nombres: "Valeria",
      apellidos: "León Paredes",
      fechaNacimiento: "1998-05-14",
    });
    expect(await screen.findByRole("status")).toHaveTextContent("Cuenta validada con el documento.");
  });

  it("si el número no es el de la cuenta, lo dice junto al campo", async () => {
    const mensaje = "No coincide con el documento de la cuenta. Valida solo con el documento de su titular.";
    validarSimulado.mockResolvedValue({ tipo: "rechazado", estado: 400, mensaje: "Revisa los datos marcados.", errores: { numeroDocumento: mensaje } });
    const persona = await abrirValidacion();

    await persona.type(campo("Número de DNI"), "87654321");
    await persona.type(campo("Fecha de nacimiento"), "14/05/1998");
    await persona.click(screen.getByRole("button", { name: "Validar cuenta" }));

    expect(await screen.findByText(mensaje)).toBeVisible();
    expect(campo("Número de DNI")).toHaveAttribute("aria-invalid", "true");
  });

  it("no envía sin el número del documento", async () => {
    const persona = await abrirValidacion();

    await persona.click(screen.getByRole("button", { name: "Validar cuenta" }));

    expect(campo("Número de DNI")).toHaveAttribute("aria-invalid", "true");
    expect(validarSimulado).not.toHaveBeenCalled();
  });

  it("una cuenta ya validada no pide nada", async () => {
    consultarSimulado.mockResolvedValue({ tipo: "aceptado", cuerpo: { ...POR_VALIDAR, validadaEn: "2026-12-01T15:00:00.000Z" } });
    const { container } = render(<ValidacionDeLaCuenta titularId={7} />);

    await vi.waitFor(() => expect(consultarSimulado).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
