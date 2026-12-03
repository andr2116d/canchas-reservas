import { describe, expect, it } from "vitest";
import { cubreElAdelanto, devolucionDelPlazo, esLaUltimaParte, validarParte } from "./parte-del-pago";

describe("validarParte", () => {
  const parte = (monto: string, medio: "TARJETA" | "YAPE" = "TARJETA") => validarParte({ monto, medio, falta: "40.00", maximoConYape: "2000.00" });

  it("acepta una parte de lo que falta, con punto o coma", () => {
    expect(parte("15")).toBeUndefined();
    expect(parte("39,90")).toBeUndefined();
    expect(parte("40.00")).toBeUndefined();
  });

  it("pide el monto y no deja pasar de lo que falta", () => {
    expect(parte("")).toBe("Ingresa el monto.");
    expect(parte("0")).toBe("El monto debe ser mayor que cero.");
    expect(parte("40.01")).toBe("El monto no puede pasar de S/ 40.00, lo que falta pagar.");
  });

  it("con Yape no pasa del máximo por cobro", () => {
    const yape = validarParte({ monto: "2000.01", medio: "YAPE", falta: "3000.00", maximoConYape: "2000.00" });

    expect(yape).toBe("Con Yape se paga como máximo S/ 2000.00 por vez.");
  });
});

describe("esLaUltimaParte", () => {
  it("con todos los pagos menos uno hechos, el que sigue completa lo que falta", () => {
    expect(esLaUltimaParte({ cobrosAprobados: 2, maximoDeCobros: 3 })).toBe(true);
    expect(esLaUltimaParte({ cobrosAprobados: 1, maximoDeCobros: 3 })).toBe(false);
  });
});

describe("devolucionDelPlazo", () => {
  it("es el porcentaje del adelanto, redondeado a céntimos", () => {
    expect(devolucionDelPlazo("40.00", 100)).toBe("40.00");
    expect(devolucionDelPlazo("33.35", 50)).toBe("16.68");
    expect(devolucionDelPlazo("40.00", 0)).toBe("0.00");
  });
});

describe("cubreElAdelanto", () => {
  it("lo cubre con lo justo o más, no con menos", () => {
    expect(cubreElAdelanto({ pagado: "40.00", adelanto: "40.00" })).toBe(true);
    expect(cubreElAdelanto({ pagado: "39.99", adelanto: "40.00" })).toBe(false);
  });
});
