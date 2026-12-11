import { type APIRequestContext, expect, type Locator, type Page } from "@playwright/test";
import { randomInt, randomUUID } from "node:crypto";

/** Fecha de los términos y la privacidad publicados que acepta quien se registra. */
export const VERSION_LEGAL_DEL_REGISTRO = "2026-12-11-2";

/** Un DNI que el servidor que hace de APIs Perú encuentra: empieza con 7. */
export const unDniQueSeEncuentra = () => String(randomInt(70_000_000, 80_000_000));

/**
 * Datos válidos y únicos para cada prueba, así ninguna choca con otra. Su DNI no empieza con 7:
 * la búsqueda no lo encuentra y los nombres se escriben a mano.
 */
export function unJugadorNuevo() {
  return {
    nombres: "Valeria",
    apellidos: "León Paredes",
    fechaNacimiento: "1998-05-14",
    numeroDocumento: String(randomInt(10_000_000, 70_000_000)),
    celular: `9${randomInt(10_000_000, 99_999_999)}`,
    correo: `jugador.${randomUUID()}@prueba.pe`,
    contrasena: "pichanga10",
  };
}

export type JugadorDePrueba = ReturnType<typeof unJugadorNuevo>;

/** Registra un jugador por la API; el contexto de `request` queda con su sesión abierta. */
export async function registrarPorApi(request: APIRequestContext, jugador: JugadorDePrueba = unJugadorNuevo()) {
  const respuesta = await request.post("/api/jugadores", { data: { ...jugador, tipoDocumento: "DNI", versionLegalAceptada: VERSION_LEGAL_DEL_REGISTRO } });
  expect(respuesta.status()).toBe(201);
  return jugador;
}

/** Escribe el DNI y espera a que la búsqueda termine y los nombres se puedan escribir. */
export async function escribirElDni(contenedor: Page | Locator, dni: string) {
  await contenedor.getByLabel(/^Número de documento/).fill(dni);
  await expect(contenedor.getByLabel(/^Nombres/)).toBeEditable();
}

/** Pasa del paso 1 del registro (quién juega) al paso 2 (contacto, acceso y firma). */
export async function pasarAlContacto(pagina: Page) {
  await pagina.getByRole("button", { name: "Continuar" }).click();
  await pagina.getByLabel(/^Celular/).waitFor();
}

/** Llena los dos pasos del registro; las etiquetas terminan en asterisco y se buscan por su comienzo. */
export async function llenarRegistro(pagina: Page, jugador: JugadorDePrueba) {
  const campo = (nombre: string) => pagina.getByLabel(new RegExp(`^${nombre}`));
  await escribirElDni(pagina, jugador.numeroDocumento);
  await campo("Nombres").fill(jugador.nombres);
  await campo("Apellidos").fill(jugador.apellidos);
  await campo("Fecha de nacimiento").fill(jugador.fechaNacimiento);
  await pasarAlContacto(pagina);
  await campo("Celular").fill(jugador.celular);
  await campo("Correo").fill(jugador.correo);
  await campo("Contraseña").fill(jugador.contrasena);
}
