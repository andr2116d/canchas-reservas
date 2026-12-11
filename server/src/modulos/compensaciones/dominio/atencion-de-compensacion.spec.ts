import {
  ConflictoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  type CompensacionPorAtender,
  decidirDevolucion,
  exigirCreditoPorHabilitar,
} from './atencion-de-compensacion';

function unaCompensacion(
  cambios: Partial<CompensacionPorAtender> = {},
): CompensacionPorAtender {
  return {
    forma: 'DINERO',
    importe: Monto.crear('40.00'),
    entregado: Monto.desdeCentimos(0),
    creditoHabilitado: false,
    ...cambios,
  };
}

describe('Atender una compensación', () => {
  describe('devolución en dinero', () => {
    it('se entrega en partes, sin pasar lo pendiente', () => {
      const pendiente = unaCompensacion({ entregado: Monto.crear('15.00') });

      expect(
        decidirDevolucion(pendiente, { monto: '25', metodo: 'EFECTIVO' }),
      ).toEqual({
        monto: Monto.crear('25.00'),
        metodo: 'EFECTIVO',
        numeroOperacion: null,
        redondeo: Monto.desdeCentimos(0),
      });
      expect(() =>
        decidirDevolucion(pendiente, { monto: '25.10', metodo: 'EFECTIVO' }),
      ).toThrow(ReglaInvalidaError);
    });

    it('lo pendiente con céntimos sueltos se entrega en efectivo a 10 céntimos hacia arriba', () => {
      const pendiente = unaCompensacion({ importe: Monto.crear('37.75') });

      const devolucion = decidirDevolucion(pendiente, {
        monto: '37.80',
        metodo: 'EFECTIVO',
      });

      expect(devolucion.monto.enSoles()).toBe('37.75');
      expect(devolucion.redondeo.enSoles()).toBe('0.05');
    });

    it('con Yape o Plin exige el número de operación', () => {
      expect(() =>
        decidirDevolucion(unaCompensacion(), { monto: '40', metodo: 'YAPE' }),
      ).toThrow(ReglaInvalidaError);
      expect(
        decidirDevolucion(unaCompensacion(), {
          monto: '40',
          metodo: 'PLIN',
          numeroOperacion: ' ab12 ',
        }).numeroOperacion,
      ).toBe('AB12');
    });

    it('no acepta un importe en cero ni sin método', () => {
      expect(() =>
        decidirDevolucion(unaCompensacion(), {
          monto: '0',
          metodo: 'EFECTIVO',
        }),
      ).toThrow(ReglaInvalidaError);
      expect(() =>
        decidirDevolucion(unaCompensacion(), { monto: '10' }),
      ).toThrow(ReglaInvalidaError);
    });

    it('si ya se entregó todo, no registra más', () => {
      const entregada = unaCompensacion({ entregado: Monto.crear('40.00') });

      expect(() =>
        decidirDevolucion(entregada, { monto: '1', metodo: 'EFECTIVO' }),
      ).toThrow(
        new ConflictoError('La devolución ya se entregó completa.', {}),
      );
    });

    it('un crédito no se devuelve en dinero', () => {
      expect(() =>
        decidirDevolucion(unaCompensacion({ forma: 'CREDITO' }), {
          monto: '40',
          metodo: 'EFECTIVO',
        }),
      ).toThrow(
        'Esta compensación es un crédito: se habilita, no se devuelve en dinero.',
      );
    });
  });

  describe('crédito', () => {
    it('se habilita una sola vez', () => {
      expect(() =>
        exigirCreditoPorHabilitar(unaCompensacion({ forma: 'CREDITO' })),
      ).not.toThrow();
      expect(() =>
        exigirCreditoPorHabilitar(
          unaCompensacion({ forma: 'CREDITO', creditoHabilitado: true }),
        ),
      ).toThrow('El crédito ya está habilitado.');
    });

    it('una devolución en dinero no se convierte en crédito', () => {
      expect(() => exigirCreditoPorHabilitar(unaCompensacion())).toThrow(
        'Esta compensación es en dinero: se registra como devolución.',
      );
    });
  });
});
