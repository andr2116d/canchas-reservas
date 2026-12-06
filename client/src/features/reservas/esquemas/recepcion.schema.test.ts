import { describe, expect, it } from "vitest";
import { esquemaDeAlta } from "./recepcion.schema";

const altaValida = (correo: string) => ({
  nombres: "Valeria",
  apellidos: "León Paredes",
  fechaNacimiento: "1998-05-14",
  tipoDocumento: "DNI" as const,
  numeroDocumento: "45678912",
  celular: "987654321",
  correo,
  versionDelAviso: "2026-12-06",
});

const errorDelCorreo = (correo: string) =>
  esquemaDeAlta("laprevia.pe").safeParse(altaValida(correo)).error?.issues.find((issue) => issue.path[0] === "correo")?.message;

describe("esquemaDeAlta de un cliente en recepción", () => {
  it("el correo es opcional", () => {
    expect(esquemaDeAlta("laprevia.pe").safeParse(altaValida("")).success).toBe(true);
  });

  it("no acepta como correo del cliente uno del personal del local", () => {
    expect(errorDelCorreo("cliente@laprevia.pe")).toBe("Usa un correo personal: @laprevia.pe es solo para el personal del local.");
  });

  it("acepta un correo personal", () => {
    expect(errorDelCorreo("cliente@gmail.com")).toBeUndefined();
  });
});
