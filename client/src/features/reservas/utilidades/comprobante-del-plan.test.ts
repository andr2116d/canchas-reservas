import { describe, expect, it } from "vitest";
import { erroresDeLaFactura, comprobanteDelPedido, BOLETA_INICIAL, revisarBoletaSinDocumento } from "./comprobante-del-plan";

describe("Factura del pago", () => {
  it("sin factura pedida no hay errores ni nada que enviar", () => {
    expect(erroresDeLaFactura(BOLETA_INICIAL)).toEqual({});
    expect(comprobanteDelPedido(BOLETA_INICIAL)).toEqual({});
  });

  it("revisa el RUC con su dígito verificador y pide la razón social", () => {
    expect(erroresDeLaFactura({ ...BOLETA_INICIAL, tipo: "FACTURA", ruc: "20131312956" })).toEqual({
      facturaRuc: "El RUC no es válido: revisa sus dígitos.",
      facturaRazonSocial: "Ingresa la razón social.",
    });
    expect(
      erroresDeLaFactura({
        ...BOLETA_INICIAL,
        tipo: "FACTURA",
        ruc: "20100047218",
        errorDeRuc: "Este RUC figura como BAJA DEFINITIVA en SUNAT y no puede recibir facturas.",
      }),
    ).toEqual({
      facturaRuc: "Este RUC figura como BAJA DEFINITIVA en SUNAT y no puede recibir facturas.",
    });
  });

  it("envía la empresa sin espacios de más y sin dirección si quedó vacía", () => {
    expect(comprobanteDelPedido({ ...BOLETA_INICIAL, tipo: "FACTURA", ruc: " 20131312955 ", razonSocial: " Deportes del Norte S.A.C. ", direccion: " " })).toEqual({
      factura: { ruc: "20131312955", razonSocial: "Deportes del Norte S.A.C." },
    });
  });

  it("revisa el importe de cada cobro y respeta la elección en el pedido", () => {
    const tipo = "BOLETA_SIN_DOCUMENTO";
    expect(revisarBoletaSinDocumento(tipo, [
      { medio: "TARJETA", monto: "700.00" },
      { medio: "BILLETERA", monto: "500.00" },
    ], "700.00")).toEqual({ disponible: true });
    expect(revisarBoletaSinDocumento(tipo, [
      { medio: "TARJETA", monto: "700.01" },
      { medio: "BILLETERA", monto: "500.00" },
    ], "700.00")).toMatchObject({ disponible: false, error: expect.stringContaining("S/ 700.00") });
    expect(comprobanteDelPedido({ ...BOLETA_INICIAL, tipo })).toEqual({ boletaSinDocumento: true });
  });

  it("en una reserva sin cuenta exige documento al elegir boleta identificada y lo envía en el pedido", () => {
    expect(erroresDeLaFactura({ ...BOLETA_INICIAL, tipo: "BOLETA_IDENTIFICADA" }, true)).toEqual({
      documentoDeBoleta: "Ingresa tu número de documento.",
    });
    expect(erroresDeLaFactura({ ...BOLETA_INICIAL, tipo: "BOLETA_IDENTIFICADA", tipoDocumento: "DNI", numeroDocumento: "123" }, true)).toEqual({
      documentoDeBoleta: "El DNI debe tener 8 dígitos.",
    });
    expect(erroresDeLaFactura({ ...BOLETA_INICIAL, tipo: "BOLETA_IDENTIFICADA", tipoDocumento: "DNI", numeroDocumento: "71234567" }, true)).toEqual({});
    expect(comprobanteDelPedido({ ...BOLETA_INICIAL, tipo: "BOLETA_IDENTIFICADA", tipoDocumento: "DNI", numeroDocumento: " 71234567 " }, true)).toEqual({
      boletaSinDocumento: false,
      documentoDeBoleta: { tipo: "DNI", numero: "71234567" },
    });
  });
});
