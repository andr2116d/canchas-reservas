import { validarCantidadEntregada } from './cantidad-entregada';

describe('cantidad de material entregado', () => {
  it.each([1, 99])('acepta el límite %i', (cantidad) => {
    expect(validarCantidadEntregada(cantidad)).toBe(cantidad);
  });

  it.each([0, -1, 100, 1.5])('rechaza la cantidad %s', (cantidad) => {
    expect(() => validarCantidadEntregada(cantidad)).toThrow(
      'Ingresa una cantidad entera de 1 a 99.',
    );
  });
});
