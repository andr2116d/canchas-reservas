import { Monto } from '../../../compartido/dominio/monto.value-object';
import { desglosarIgv, montoEnLetras } from './montos-del-comprobante';

describe('Montos del comprobante', () => {
  describe('desglosarIgv', () => {
    it.each([
      ['30.00', '25.42', '4.58'],
      ['60.00', '50.85', '9.15'],
      ['0.01', '0.01', '0.00'],
      ['83.33', '70.62', '12.71'],
    ])(
      'S/ %s con IGV incluido son %s de valor de venta y %s de IGV',
      (total, valor, igv) => {
        const desglose = desglosarIgv(Monto.crear(total));

        expect(desglose.valorDeVenta.enSoles()).toBe(valor);
        expect(desglose.igv.enSoles()).toBe(igv);
        expect(desglose.valorDeVenta.centimos + desglose.igv.centimos).toBe(
          Monto.crear(total).centimos,
        );
      },
    );
  });

  describe('montoEnLetras', () => {
    it.each([
      ['30.00', 'TREINTA CON 00/100 SOLES'],
      ['1.50', 'UNO CON 50/100 SOLES'],
      ['21.00', 'VEINTIUNO CON 00/100 SOLES'],
      ['115.90', 'CIENTO QUINCE CON 90/100 SOLES'],
      ['100.00', 'CIEN CON 00/100 SOLES'],
      ['1500.00', 'MIL QUINIENTOS CON 00/100 SOLES'],
      ['2345.67', 'DOS MIL TRESCIENTOS CUARENTA Y CINCO CON 67/100 SOLES'],
      ['0.80', 'CERO CON 80/100 SOLES'],
    ])('S/ %s se escribe «%s»', (monto, texto) => {
      expect(
        montoEnLetras(Monto.desdeCentimos(Math.round(Number(monto) * 100))),
      ).toBe(texto);
    });
  });
});
