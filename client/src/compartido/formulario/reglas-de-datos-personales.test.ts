import { describe, expect, it } from "vitest";
import { reglaDeCorreoDeJugador, reglasDeDatosPersonales } from "./reglas-de-datos-personales";

describe("reglasDeDatosPersonales", () => {
  it("habla en segunda persona a quien llena sus propios datos", () => {
    const reglas = reglasDeDatosPersonales("propia");

    expect(reglas.nombres("")).toBe("Ingresa tus nombres.");
    expect(reglas.fechaNacimiento("2015-01-01")).toBe("Debes tener al menos 18 años para crear tu cuenta.");
    expect(reglas.documento("DNI", "")).toBe("Ingresa tu número de documento.");
  });

  it("habla de la otra persona cuando el personal llena sus datos", () => {
    const reglas = reglasDeDatosPersonales("ajena");

    expect(reglas.nombres("")).toBe("Ingresa los nombres.");
    expect(reglas.fechaNacimiento("2015-01-01")).toBe("Debe tener al menos 18 años.");
    expect(reglas.celular("")).toBe("Ingresa el número de celular.");
  });

  it("aplica las mismas reglas de formato en las dos voces", () => {
    for (const voz of ["propia", "ajena"] as const) {
      expect(reglasDeDatosPersonales(voz).documento("DNI", "1234")).toBe("El DNI debe tener 8 dígitos.");
      expect(reglasDeDatosPersonales(voz).celular("812345678")).toBe("El celular debe empezar con 9.");
    }
  });
});

describe("reglaDeCorreoDeJugador", () => {
  const regla = reglaDeCorreoDeJugador("laprevia.pe");

  it("rechaza el correo del personal, sin importar mayúsculas ni espacios", () => {
    const mensaje = "Usa un correo personal: @laprevia.pe es solo para el personal del local.";

    expect(regla("rosa@laprevia.pe")).toBe(mensaje);
    expect(regla(" Rosa@LaPrevia.PE ")).toBe(mensaje);
  });

  it("acepta un correo personal, aunque contenga el nombre del local", () => {
    expect(regla("valeria@gmail.com")).toBeUndefined();
    expect(regla("hincha@laprevia.pe.com")).toBeUndefined();
    expect(regla("laprevia.pe@gmail.com")).toBeUndefined();
  });

  it("sigue avisando primero si falta o no tiene formato", () => {
    expect(regla("")).toBe("Ingresa tu correo.");
    expect(regla("rosa@")).toBe("El correo no tiene un formato válido.");
  });
});
