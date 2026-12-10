import { describe, expect, it } from "vitest";
import type { PrevisionDeCancelacion } from "./cancelacion";
import { formaPorDefecto, leerEleccion } from "./eleccion-de-devolucion";

const BASE: PrevisionDeCancelacion = {
  pagado: "30.00",
  desdeHoras: 24,
  porcentaje: 100,
  formas: ["DINERO", "CREDITO"],
  aSusMedios: null,
  devolucionDelAnticipo: "30.00",
  excedente: "0.00",
  retenido: "0.00",
  totalADevolver: "30.00",
  turnos: [{ inicio: "2026-12-05T00:00:00.000Z", minutosDeAnticipacion: 1800, desdeHoras: 24, porcentaje: 100, anticipo: "30.00", devolucion: "30.00", retenido: "0.00" }],
};

const CON_TARJETA_Y_QR: PrevisionDeCancelacion = {
  ...BASE,
  formas: ["A_SUS_MEDIOS", "DINERO", "CREDITO"],
  aSusMedios: [
    { medio: "TARJETA", monto: "20.00", vuelveSolo: true },
    { medio: "BILLETERA", monto: "10.00", vuelveSolo: false },
  ],
};

describe("formaPorDefecto", () => {
  it("marca devolver a los medios cuando se ofrece", () => {
    expect(formaPorDefecto(CON_TARJETA_Y_QR)).toBe("A_SUS_MEDIOS");
  });

  it("con una sola forma la marca; con dinero o crédito no marca ninguna", () => {
    expect(formaPorDefecto({ ...BASE, formas: ["DINERO"] })).toBe("DINERO");
    expect(formaPorDefecto(BASE)).toBeUndefined();
  });
});

describe("leerEleccion", () => {
  it("pide elegir la forma si hay varias y no se eligió", () => {
    expect(leerEleccion(BASE, {})).toEqual({ error: "Elige cómo recibir la devolución." });
  });

  it("a los medios con algo que no vuelve solo pide elegir crédito o recepción", () => {
    expect(leerEleccion(CON_TARJETA_Y_QR, { forma: "A_SUS_MEDIOS" })).toEqual({
      error: "Elige si lo pagado con QR va como crédito o en recepción.",
    });
    expect(leerEleccion(CON_TARJETA_Y_QR, { forma: "A_SUS_MEDIOS", restoEn: "CREDITO" })).toEqual({
      pedido: { forma: "A_SUS_MEDIOS", restoEn: "CREDITO" },
    });
  });

  it("si solo se ofrece recepción, lo que no vuelve solo va ahí sin preguntar", () => {
    const sinCredito = { ...CON_TARJETA_Y_QR, formas: ["A_SUS_MEDIOS", "DINERO"] as const };

    expect(leerEleccion({ ...sinCredito, formas: [...sinCredito.formas] }, { forma: "A_SUS_MEDIOS" })).toEqual({
      pedido: { forma: "A_SUS_MEDIOS", restoEn: "DINERO" },
    });
  });

  it("todo en recepción o como crédito no lleva la elección del resto", () => {
    expect(leerEleccion(CON_TARJETA_Y_QR, { forma: "CREDITO", restoEn: "DINERO" })).toEqual({ pedido: { forma: "CREDITO" } });
  });

  it("sin nada que devolver no pide nada", () => {
    expect(leerEleccion({ ...BASE, formas: [] }, {})).toEqual({ pedido: {} });
  });
});
