import { describe, expect, it } from "vitest";
import { erroresDeLaFactura, facturaDelPedido, SIN_FACTURA } from "./factura-del-pago";

describe("Factura del pago", () => {
  it("sin factura pedida no hay errores ni nada que enviar", () => {
    expect(erroresDeLaFactura(SIN_FACTURA)).toEqual({});
    expect(facturaDelPedido(SIN_FACTURA)).toBeUndefined();
  });

  it("revisa el RUC con su dígito verificador y pide la razón social", () => {
    expect(erroresDeLaFactura({ ...SIN_FACTURA, pedida: true, ruc: "20131312956" })).toEqual({
      facturaRuc: "El RUC no es válido: revisa sus dígitos.",
      facturaRazonSocial: "Ingresa la razón social.",
    });
  });

  it("envía la empresa sin espacios de más y sin dirección si quedó vacía", () => {
    expect(facturaDelPedido({ pedida: true, ruc: " 20131312955 ", razonSocial: " Deportes del Norte S.A.C. ", direccion: " " })).toEqual({
      ruc: "20131312955",
      razonSocial: "Deportes del Norte S.A.C.",
    });
  });
});
