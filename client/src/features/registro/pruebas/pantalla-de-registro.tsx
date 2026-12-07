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

/** Llena el paso 1, quién juega, con datos válidos y escritos a mano. */
export async function llenarPasoDelJugador(persona: Persona) {
  await escribirElDni(persona);
  await persona.type(campo("Nombres"), "Valeria");
  await persona.type(campo("Apellidos"), "León Paredes");
  await persona.type(campo("Fecha de nacimiento"), "1998-05-14");
}

/** Pasa al paso 2 con «Continuar». */
export async function irAlPasoDelContacto(persona: Persona) {
  await persona.click(screen.getByRole("button", { name: "Continuar" }));
  await waitFor(() => expect(campo("Celular")).toBeVisible());
}

/** Llena el paso 1 y pasa al paso 2, contacto y acceso. */
export async function llegarAlPasoDelContacto(persona: Persona) {
  await llenarPasoDelJugador(persona);
  await irAlPasoDelContacto(persona);
}

/** Abre el registro ya en el paso 2, con el paso 1 lleno. */
export async function mostrarElPasoDelContacto(): Promise<Persona> {
  const persona = mostrarRegistro();
  await llegarAlPasoDelContacto(persona);
  return persona;
}

/** Escribe datos que cumplen todas las reglas del registro, en sus dos pasos. */
export async function llenarDatosValidos(persona: Persona) {
  await llenarPasoDelJugador(persona);
  await irAlPasoDelContacto(persona);
  await persona.type(campo("Celular"), "987654321");
  await persona.type(campo("Correo"), "valeria@gmail.com");
  await persona.type(campo("Contraseña"), "pichanga10");
}
