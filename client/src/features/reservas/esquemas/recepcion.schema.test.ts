import { describe, expect, it } from "vitest";
import { esquemaDeAlta, esquemaDeCobro } from "./recepcion.schema";

const altaValida = (correo: string) => ({
  nombres: "Valeria",
  apellidos: "León Paredes",
  fechaNacimiento: "1998-05-14",
  tipoDocumento: "DNI" as const,
  numeroDocumento: "45678912",
  celular: "987654321",
  correo,
  versionDelAviso: "2026-12-11-2",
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

describe("esquemaDeCobro en efectivo y billeteras", () => {
  const errores = (
    esquema: ReturnType<typeof esquemaDeCobro>,
    monto: string,
    metodo: "EFECTIVO" | "YAPE" | "PLIN",
    extra: { numeroOperacion?: string; evidenciaId?: number } = {},
  ) => {
    const numeroOperacion =
      extra.numeroOperacion ??
      (metodo === "YAPE" ? "12345678" : metodo === "PLIN" ? "PLIN1234" : "");
    const evidenciaId =
      "evidenciaId" in extra
        ? extra.evidenciaId
        : metodo === "EFECTIVO"
          ? undefined
          : 10;
    const resultado = esquema.safeParse({
      cobrar: true,
      monto,
      metodo,
      numeroOperacion,
      evidenciaId,
    });
    return resultado.success
      ? {}
      : Object.fromEntries(resultado.error.issues.map((i) => [i.path[0], i.message]));
  };

  it("acepta el saldo a 10 céntimos hacia abajo, como el server", () => {
    const saldo = esquemaDeCobro("29.75", "29.75");

    expect(errores(saldo, "29.70", "EFECTIVO")).toEqual({});
    expect(errores(saldo, "29.75", "YAPE")).toEqual({});
    expect(errores(saldo, "29.70", "YAPE")).toEqual({ monto: "Falta cobrar S/ 0.05." });
  });

  it("no acepta en efectivo céntimos que no existen en monedas", () => {
    expect(errores(esquemaDeCobro("29.75", "29.75"), "29.75", "EFECTIVO")).toEqual({
      monto: "En efectivo usa múltiplos de 10 céntimos: no hay monedas de 1 ni de 5 céntimos.",
    });
  });

  it("exige formato estricto y captura en cobros con Yape y Plin, pero no en devoluciones", () => {
    const saldo = esquemaDeCobro("40.00", "40.00");

    expect(errores(saldo, "40.00", "YAPE", { numeroOperacion: "ABC123", evidenciaId: undefined })).toEqual({
      numeroOperacion: "En Yape el código de operación tiene entre 6 y 10 dígitos.",
      evidenciaId: "Sube la captura del comprobante de pago.",
    });
    expect(errores(saldo, "40.00", "PLIN", { numeroOperacion: "ABCDEF", evidenciaId: 5 })).toEqual({
      numeroOperacion: "En Plin el código de operación tiene entre 6 y 20 caracteres alfanuméricos con al menos 4 dígitos.",
    });

    const devolucion = esquemaDeCobro("0.01", "37.75", "Ingresa un importe mayor que cero.", "DEVOLUCION");
    expect(errores(devolucion, "37.80", "EFECTIVO")).toEqual({});
    expect(errores(devolucion, "37.90", "EFECTIVO")).toEqual({ monto: "Corrige el monto. El máximo es S/ 37.80." });
    expect(errores(devolucion, "37.80", "YAPE", { numeroOperacion: "op1", evidenciaId: undefined })).toEqual({
      monto: "Corrige el monto. El máximo es S/ 37.75.",
    });
  });
});
