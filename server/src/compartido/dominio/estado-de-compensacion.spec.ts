import { estadoDeCompensacion, porEntregar } from './estado-de-compensacion';
import { Monto } from './monto.value-object';

const soles = (texto: string) => Monto.crear(texto);
const cero = Monto.desdeCentimos(0);

describe('Estado de una compensación', () => {
  it('en dinero: pendiente, entregada en parte o entregada, según lo entregado', () => {
    const dinero = {
      forma: 'DINERO' as const,
      importe: soles('40.00'),
      creditoHabilitado: false,
    };

    expect(estadoDeCompensacion({ ...dinero, entregado: cero })).toBe(
      'PENDIENTE',
    );
    expect(estadoDeCompensacion({ ...dinero, entregado: soles('15.00') })).toBe(
      'PARCIAL',
    );
    expect(estadoDeCompensacion({ ...dinero, entregado: soles('40.00') })).toBe(
      'ENTREGADA',
    );
  });

  it('en crédito: pendiente hasta que se habilita', () => {
    const credito = {
      forma: 'CREDITO' as const,
      importe: soles('40.00'),
      entregado: cero,
    };

    expect(estadoDeCompensacion({ ...credito, creditoHabilitado: false })).toBe(
      'PENDIENTE',
    );
    expect(estadoDeCompensacion({ ...credito, creditoHabilitado: true })).toBe(
      'HABILITADO',
    );
  });

  it('lo que falta entregar es el importe menos lo entregado', () => {
    expect(
      porEntregar({
        importe: soles('40.00'),
        entregado: soles('15.50'),
      }).enSoles(),
    ).toBe('24.50');
  });
});
