import { describe, expect, it } from "vitest";
import { erroresDelPlan, partesDelPlan } from "./plan-de-pago";

const LIMITES = { maximoConYape: "2000.00", conQr: { minimo: "6.00", maximo: "500.00" }, restantes: 3 };

describe("partesDelPlan", () => {
  it("cobra en orden Yape, tarjeta y QR; la última completa lo que falta", () => {
    const partes = partesDelPlan(["BILLETERA", "TARJETA", "YAPE"], { YAPE: "20", TARJETA: "15.50", BILLETERA: "999" }, "60.00");

    expect(partes).toEqual([
      { medio: "YAPE", monto: "20" },
      { medio: "TARJETA", monto: "15.50" },
      { medio: "BILLETERA", monto: "24.50" },
    ]);
  });

  it("con un solo medio paga todo lo que falta", () => {
    expect(partesDelPlan(["TARJETA"], {}, "30.00")).toEqual([{ medio: "TARJETA", monto: "30.00" }]);
  });

  it("sin medios no hay partes", () => {
    expect(partesDelPlan([], {}, "30.00")).toEqual([]);
  });

  it("si S/ 0.75 de Yape y S/ 1.00 de tarjeta superan S/ 1.50, el QR queda en cero y el plan es inválido", () => {
    const partes = partesDelPlan(["YAPE", "TARJETA", "BILLETERA"], { YAPE: "0.75", TARJETA: "1" }, "1.50");

    expect(partes.at(-1)).toEqual({ medio: "BILLETERA", monto: "0.00" });
    expect(erroresDelPlan(partes, LIMITES)).toHaveProperty("BILLETERA");
  });

  it("con Yape y tarjeta, editar tarjeta recalcula Yape sin pasarse del total ante entradas inválidas", () => {
    expect(partesDelPlan(["YAPE", "TARJETA"], { TARJETA: "2.50" }, "6.00", false)).toEqual([
      { medio: "YAPE", monto: "3.50" },
      { medio: "TARJETA", monto: "2.50" },
    ]);
    expect(partesDelPlan(["YAPE", "TARJETA"], { TARJETA: "-5" }, "6.00", false)).toEqual([
      { medio: "YAPE", monto: "6.00" },
      { medio: "TARJETA", monto: "-5" },
    ]);
  });
});

describe("erroresDelPlan", () => {
  const errores = (medios: Parameters<typeof partesDelPlan>[0], montos: Parameters<typeof partesDelPlan>[1], limites = LIMITES) =>
    erroresDelPlan(partesDelPlan(medios, montos, "60.00"), limites);

  it("un plan válido no tiene errores", () => {
    expect(errores(["YAPE", "TARJETA", "BILLETERA"], { YAPE: "20", TARJETA: "20" })).toEqual({});
  });

  it("pide elegir al menos un medio y no más de los pagos que quedan", () => {
    expect(errores([], {})).toEqual({ medios: "Elige cómo pagas." });
    expect(errores(["YAPE", "TARJETA"], { YAPE: "10" }, { ...LIMITES, restantes: 1 })).toEqual({
      medios: "Te queda 1 pago: elige un solo medio.",
    });
  });

  it("revisa el monto de cada medio que no es el último", () => {
    expect(errores(["YAPE", "TARJETA"], { YAPE: "" })).toEqual({ YAPE: "Ingresa el monto." });
    expect(errores(["YAPE", "TARJETA"], { TARJETA: "" })).toEqual({ TARJETA: "Ingresa el monto." });
    expect(errores(["YAPE", "TARJETA"], { TARJETA: "0" })).toEqual({ TARJETA: "El monto debe ser mayor que cero." });
  });

  it("si los otros medios ya cubren todo, el último se queda sin monto", () => {
    expect(errores(["YAPE", "TARJETA"], { YAPE: "60" })).toEqual({
      TARJETA: "Los otros medios ya cubren todo: quita este medio o baja sus montos.",
    });
  });

  it("con Yape no pasa del máximo y con QR va de S/ 6 a S/ 500", () => {
    expect(erroresDelPlan(partesDelPlan(["YAPE"], {}, "2500.00"), LIMITES)).toEqual({ YAPE: "Con Yape se paga como máximo S/ 2000.00 por vez." });
    expect(errores(["TARJETA", "BILLETERA"], { TARJETA: "55" })).toEqual({
      BILLETERA: "Con QR se paga desde S/ 6.00 hasta S/ 500.00. Ajusta el reparto o quita el QR.",
    });
  });

  it("sin QR ignora BILLETERA, permite hasta 2 partes, valida saldos extremos y bloquea sin pagos restantes", () => {
    const sinQr = { maximoConYape: "2000.00", conQr: null, restantes: 2 };

    expect(partesDelPlan(["YAPE", "TARJETA", "BILLETERA"], { YAPE: "10" }, "30.00", false)).toEqual([
      { medio: "YAPE", monto: "10" },
      { medio: "TARJETA", monto: "20.00" },
    ]);
    expect(erroresDelPlan(partesDelPlan(["YAPE", "TARJETA"], { YAPE: "2000" }, "2500.00", false), sinQr)).toEqual({});
    expect(erroresDelPlan(partesDelPlan(["TARJETA"], {}, "1.50", false), sinQr)).toEqual({});
    expect(erroresDelPlan(partesDelPlan(["YAPE", "TARJETA"], { YAPE: "0.10" }, "0.10", false), sinQr)).toEqual({
      TARJETA: "Los otros medios ya cubren todo: quita este medio o baja sus montos.",
    });
    expect(erroresDelPlan(partesDelPlan(["TARJETA"], {}, "30.00", false), { ...sinQr, restantes: 0 })).toEqual({
      medios: "Ya se hicieron los pagos permitidos para esta reserva.",
    });
    expect(erroresDelPlan([{ medio: "BILLETERA", monto: "30.00" }], sinQr)).toEqual({
      BILLETERA: "El pago con QR no está disponible por ahora. Paga con tarjeta o Yape.",
    });
  });
});
