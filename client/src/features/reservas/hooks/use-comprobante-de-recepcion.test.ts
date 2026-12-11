import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useComprobanteDeRecepcion } from "./use-comprobante-de-recepcion";

describe("useComprobanteDeRecepcion", () => {
  it("propone una boleta sin documento al corregir un importe hasta el límite para una ficha sin documento", () => {
    const { result, rerender } = renderHook(
      ({ monto }) => useComprobanteDeRecepcion(false, monto),
      { initialProps: { monto: "700.01" } },
    );
    expect(result.current.campos.comprobante.tipo).toBe("BOLETA_IDENTIFICADA");

    rerender({ monto: "700.00" });

    expect(result.current.campos.comprobante.tipo).toBe("BOLETA_SIN_DOCUMENTO");
    expect(result.current.paraEnviar()).toEqual({ boletaSinDocumento: true });
  });

  it("pide un documento cuando el importe supera el límite y la ficha no lo tiene", () => {
    const { result, rerender } = renderHook(
      ({ monto }) => useComprobanteDeRecepcion(false, monto),
      { initialProps: { monto: "700.00" } },
    );
    rerender({ monto: "700.01" });

    act(() => { expect(result.current.validar()).toBe(false); });

    expect(result.current.campos.comprobante.tipo).toBe("BOLETA_IDENTIFICADA");
    expect(result.current.campos.errores.documentoDeBoleta).toBeTruthy();
  });

  it("conserva la factura elegida y muestra el rechazo en su campo", () => {
    const { result, rerender } = renderHook(
      ({ monto }) => useComprobanteDeRecepcion(true, monto),
      { initialProps: { monto: "700.00" } },
    );
    act(() => result.current.campos.alCambiar({ ...result.current.campos.comprobante, tipo: "FACTURA" }));
    rerender({ monto: "700.01" });

    act(() => { result.current.aplicarErroresDelServer({ "cobro.factura.ruc": "Revisa el RUC." }); });

    expect(result.current.campos.comprobante.tipo).toBe("FACTURA");
    expect(result.current.campos.errores.facturaRuc).toBe("Revisa el RUC.");
  });
});
