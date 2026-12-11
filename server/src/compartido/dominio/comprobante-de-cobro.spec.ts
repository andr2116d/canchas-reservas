import { Monto } from './monto.value-object';
import { ReglaInvalidaError } from './dominio.error';
import { validarComprobantePresencial } from './comprobante-de-cobro';

const soles = (t: string) => Monto.crear(t);

describe('validarComprobantePresencial', () => {
  it('con titular con documento propone boleta identificada por defecto y permite boleta sin documento hasta S/ 700', () => {
    expect(validarComprobantePresencial({}, soles('80.00'), true)).toEqual({
      boletaSinDocumento: false,
      documentoDeBoleta: null,
      factura: null,
    });
    expect(
      validarComprobantePresencial(
        { boletaSinDocumento: true },
        soles('700.00'),
        true,
      ),
    ).toEqual({
      boletaSinDocumento: true,
      documentoDeBoleta: null,
      factura: null,
    });
  });

  it('con titular sin documento propone boleta sin documento hasta S/ 700 y exige documento sobre S/ 700', () => {
    expect(validarComprobantePresencial({}, soles('200.00'), false)).toEqual({
      boletaSinDocumento: true,
      documentoDeBoleta: null,
      factura: null,
    });
    expect(() =>
      validarComprobantePresencial({}, soles('700.10'), false),
    ).toThrow(ReglaInvalidaError);
    const identificada = validarComprobantePresencial(
      { documentoDeBoleta: { tipo: 'DNI', numero: '45678912' } },
      soles('750.00'),
      false,
    );
    expect(identificada.documentoDeBoleta?.numero).toBe('45678912');
  });

  it('valida factura con RUC y rechaza combinarla con boleta sin documento', () => {
    const conFactura = validarComprobantePresencial(
      {
        factura: {
          ruc: '20131312955',
          razonSocial: 'Inversiones La Previa S.A.C.',
        },
      },
      soles('120.00'),
      true,
    );
    expect(conFactura.factura?.ruc).toBe('20131312955');
    expect(() =>
      validarComprobantePresencial(
        {
          boletaSinDocumento: true,
          factura: { ruc: '20131312955', razonSocial: 'Empresa S.A.C.' },
        },
        soles('120.00'),
        true,
      ),
    ).toThrow(ReglaInvalidaError);
  });
});
