import { Monto } from '../../../compartido/dominio/monto.value-object';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import {
  conceptosDeLaParte,
  creditoAplicable,
  estadoTrasElPago,
  maximoDeCobros,
  porPagar,
  validarParte,
} from './plan-de-pago';

const soles = (texto: string) => Monto.crear(texto);
const cero = Monto.desdeCentimos(0);
const unaReserva = () => ({ precio: soles('60'), adelanto: soles('30') });

describe('Plan de pago', () => {
  describe('porPagar', () => {
    it('con el adelanto elegido falta el adelanto menos lo pagado', () => {
      expect(porPagar('ADELANTO', unaReserva(), soles('10')).enSoles()).toBe(
        '20.00',
      );
    });

    it('con el total elegido falta el precio menos lo pagado', () => {
      expect(porPagar('TOTAL', unaReserva(), soles('10')).enSoles()).toBe(
        '50.00',
      );
    });

    it('si ya se pagó lo elegido, o más, no falta nada', () => {
      expect(porPagar('ADELANTO', unaReserva(), soles('45')).enSoles()).toBe(
        '0.00',
      );
    });
  });

  describe('creditoAplicable', () => {
    it('usa todo el crédito si no pasa del adelanto que falta', () => {
      expect(creditoAplicable(soles('20'), unaReserva(), cero).enSoles()).toBe(
        '20.00',
      );
    });

    it('nunca usa más crédito que el adelanto que falta', () => {
      expect(
        creditoAplicable(soles('50'), unaReserva(), soles('10')).enSoles(),
      ).toBe('20.00');
    });

    it('con el adelanto cubierto no usa crédito', () => {
      expect(
        creditoAplicable(soles('50'), unaReserva(), soles('30')).enSoles(),
      ).toBe('0.00');
    });
  });

  describe('validarParte', () => {
    const unaParte = (
      cambios: Partial<Parameters<typeof validarParte>[0]>,
    ) => ({
      monto: soles('10'),
      medio: 'TARJETA' as const,
      falta: soles('30'),
      cobrosAprobados: 0,
      ...cambios,
    });

    it('acepta una parte menor o igual a lo que falta', () => {
      expect(() => validarParte(unaParte({}))).not.toThrow();
      expect(() =>
        validarParte(unaParte({ monto: soles('30') })),
      ).not.toThrow();
    });

    it('rechaza una parte mayor que lo que falta', () => {
      expect(() => validarParte(unaParte({ monto: soles('30.01') }))).toThrow(
        new ValorInvalidoError(
          'El monto no puede pasar de S/ 30.00, lo que falta pagar.',
        ),
      );
    });

    it('con dos cobros aprobados, el tercero debe completar lo que falta', () => {
      expect(() =>
        validarParte(unaParte({ cobrosAprobados: 2, monto: soles('20') })),
      ).toThrow(
        new ValorInvalidoError(
          'El tercer pago debe completar lo que falta: S/ 30.00.',
        ),
      );
      expect(() =>
        validarParte(unaParte({ cobrosAprobados: 2, monto: soles('30') })),
      ).not.toThrow();
    });

    it('no admite un cuarto cobro', () => {
      expect(() => validarParte(unaParte({ cobrosAprobados: 3 }))).toThrow(
        new ValorInvalidoError('Ya se hicieron los 3 pagos permitidos.'),
      );
    });

    it('con Yape cobra como máximo S/ 2000 por vez', () => {
      const grande = { falta: soles('2500'), medio: 'YAPE' as const };

      expect(() =>
        validarParte(unaParte({ ...grande, monto: soles('2000.01') })),
      ).toThrow(
        new ValorInvalidoError(
          'Con Yape se paga como máximo S/ 2000.00 por vez.',
        ),
      );
      expect(() =>
        validarParte(unaParte({ ...grande, monto: soles('2000') })),
      ).not.toThrow();
    });

    it('con QR la parte va al final: completa lo que falta', () => {
      expect(() =>
        validarParte(unaParte({ medio: 'BILLETERA', monto: soles('20') })),
      ).toThrow(
        new ValorInvalidoError(
          'El pago con QR va al final y completa lo que falta: S/ 30.00.',
        ),
      );
      expect(() =>
        validarParte(unaParte({ medio: 'BILLETERA', monto: soles('30') })),
      ).not.toThrow();
    });

    it('con QR se paga entre S/ 6 y S/ 500, como pide Culqi para las billeteras', () => {
      const conQr = (falta: string) =>
        unaParte({
          medio: 'BILLETERA',
          falta: soles(falta),
          monto: soles(falta),
        });

      expect(() => validarParte(conQr('5.99'))).toThrow(
        new ValorInvalidoError(
          'Con QR se paga desde S/ 6.00 hasta S/ 500.00. Usa tarjeta o Yape para esta parte.',
        ),
      );
      expect(() => validarParte(conQr('500.01'))).toThrow(ValorInvalidoError);
      expect(() => validarParte(conQr('6'))).not.toThrow();
      expect(() => validarParte(conQr('500'))).not.toThrow();
    });

    it('sin nada por pagar no acepta otra parte', () => {
      expect(() => validarParte(unaParte({ falta: cero }))).toThrow(
        new ValorInvalidoError('La reserva ya no tiene nada por pagar.'),
      );
    });

    it('sin pago con QR el tope baja a 2 cobros, rechaza QR y el segundo pago completa lo que falta', () => {
      expect(maximoDeCobros(true)).toBe(3);
      expect(maximoDeCobros(false)).toBe(2);
      expect(() =>
        validarParte(
          unaParte({
            medio: 'BILLETERA',
            monto: soles('30'),
            pagoConQr: false,
          }),
        ),
      ).toThrow(
        new ValorInvalidoError(
          'El pago con QR no está disponible por ahora. Paga con tarjeta o Yape.',
        ),
      );
      expect(() =>
        validarParte(
          unaParte({
            cobrosAprobados: 1,
            monto: soles('20'),
            pagoConQr: false,
          }),
        ),
      ).toThrow(
        new ValorInvalidoError(
          'El segundo pago debe completar lo que falta: S/ 30.00.',
        ),
      );
      expect(() =>
        validarParte(
          unaParte({
            cobrosAprobados: 1,
            monto: soles('30'),
            pagoConQr: false,
          }),
        ),
      ).not.toThrow();
      expect(() =>
        validarParte(
          unaParte({
            cobrosAprobados: 2,
            monto: soles('30'),
            pagoConQr: false,
          }),
        ),
      ).toThrow(
        new ValorInvalidoError('Ya se hicieron los 2 pagos permitidos.'),
      );
    });
  });

  describe('conceptosDeLaParte', () => {
    it('lo que cubre el adelanto es adelanto y lo que pasa de él es saldo', () => {
      expect(
        conceptosDeLaParte(soles('25'), unaReserva(), soles('20')).map(
          ({ concepto, monto }) => [concepto, monto.enSoles()],
        ),
      ).toEqual([
        ['ADELANTO', '10.00'],
        ['SALDO', '15.00'],
      ]);
    });

    it('con el adelanto ya cubierto todo es saldo', () => {
      expect(
        conceptosDeLaParte(soles('10'), unaReserva(), soles('30')).map(
          ({ concepto }) => concepto,
        ),
      ).toEqual(['SALDO']);
    });
  });

  describe('estadoTrasElPago', () => {
    const tras = (
      pagado: string,
      objetivo: 'ADELANTO' | 'TOTAL',
      vencida = false,
    ) =>
      estadoTrasElPago({
        objetivo,
        reserva: unaReserva(),
        pagado: soles(pagado),
        vencida,
      });

    it('se confirma al completar lo elegido', () => {
      expect(tras('30', 'ADELANTO')).toBe('CONFIRMADA');
      expect(tras('60', 'TOTAL')).toBe('CONFIRMADA');
    });

    it('sigue pendiente de pago si falta y el plazo no venció', () => {
      expect(tras('40', 'TOTAL')).toBe('PENDIENTE_DE_PAGO');
    });

    it('si vence con el adelanto cubierto queda confirmada', () => {
      expect(tras('30', 'TOTAL', true)).toBe('CONFIRMADA');
    });

    it('si vence sin cubrir el adelanto expira', () => {
      expect(tras('20', 'ADELANTO', true)).toBe('EXPIRADA');
    });
  });
});
