import { describe, expect, it } from "vitest";
import { esquemaDelTope } from "./tope-de-turnos.schema";

const error = (turnos: string) => {
  const resultado = esquemaDelTope.safeParse({ turnos });
  return resultado.success ? undefined : resultado.error.issues[0].message;
};

describe("esquemaDelTope", () => {
  it.each(["1", "4", "24", " 12 "])("acepta «%s», como el server", (turnos) => {
    expect(error(turnos)).toBeUndefined();
  });

  it("pide los turnos si está vacío", () => {
    expect(error("")).toBe("Ingresa cuántos turnos seguidos.");
  });

  it.each(["0", "25", "04", "2.5", "cuatro"])("rechaza «%s» con el mismo mensaje del server", (turnos) => {
    expect(error(turnos)).toBe("Usa un número entero de turnos, de 1 a 24.");
  });
});
