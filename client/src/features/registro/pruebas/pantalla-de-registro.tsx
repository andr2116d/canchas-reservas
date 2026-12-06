import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect } from "vitest";
import { RegistroDeJugador } from "../componentes/registro-de-jugador";

export type Persona = ReturnType<typeof userEvent.setup>;

/** Abre la pantalla de registro y devuelve a la persona que la usa. */
export function mostrarRegistro(): Persona {
  const persona = userEvent.setup();
  render(<RegistroDeJugador dominioCorporativo="laprevia.pe" />);
  return persona;
}

/** Busca un campo por su etiqueta; la visible lleva un asterisco al final, por eso se busca por su comienzo. */
export const campo = (nombre: string) => screen.getByLabelText(new RegExp(`^${nombre}`));

export const botonCrearCuenta = () => screen.getByRole("button", { name: "Crear mi cuenta" });

/**
 * Escribe el DNI y espera a que se puedan escribir los nombres. Las pruebas simulan una búsqueda
 * que no está disponible, así que los nombres se escriben a mano.
 */
export async function escribirElDni(persona: Persona, dni = "45678912") {
  await persona.type(campo("Número de documento"), dni);
  await waitFor(() => expect(campo("Nombres")).not.toHaveAttribute("readonly"));
}

/** Escribe datos que cumplen todas las reglas del registro. */
export async function llenarDatosValidos(persona: Persona) {
  await escribirElDni(persona);
  await persona.type(campo("Nombres"), "Valeria");
  await persona.type(campo("Apellidos"), "León Paredes");
  await persona.type(campo("Fecha de nacimiento"), "1998-05-14");
  await persona.type(campo("Celular"), "987654321");
  await persona.type(campo("Correo"), "valeria@gmail.com");
  await persona.type(campo("Contraseña"), "pichanga10");
}
