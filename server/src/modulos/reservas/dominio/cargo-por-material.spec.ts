import { Monto } from '../../../compartido/dominio/monto.value-object';
import { calcularCargoPorMaterial } from './cargo-por-material';

describe('cargo por material perdido o roto', () => {
  const precioPorUnidad = Monto.crear('12.55');

  it('deja el total en cero si todo volvió en buen estado', () => {
    const { total } = calcularCargoPorMaterial([
      { entregadas: 4, devueltasEnBuenEstado: 4, precioPorUnidad },
    ]);

    expect(total.enSoles()).toBe('0.00');
  });

  it('cobra solo las unidades perdidas o rotas, cada línea a 10 céntimos hacia abajo', () => {
    const { subtotales, total } = calcularCargoPorMaterial([
      { entregadas: 4, devueltasEnBuenEstado: 2, precioPorUnidad },
      {
        entregadas: 1,
        devueltasEnBuenEstado: 0,
        precioPorUnidad: Monto.crear('5.15'),
      },
    ]);

    expect(subtotales.map((linea) => linea.unidadesConCargo)).toEqual([2, 1]);
    expect(subtotales.map((linea) => linea.subtotal.enSoles())).toEqual([
      '25.10',
      '5.10',
    ]);
    expect(total.enSoles()).toBe('30.20');
  });

  it.each([-1, 1.5, 5])(
    'rechaza un conteo de devolución inválido de %s',
    (devueltasEnBuenEstado) => {
      expect(() =>
        calcularCargoPorMaterial([
          { entregadas: 4, devueltasEnBuenEstado, precioPorUnidad },
        ]),
      ).toThrow(
        expect.objectContaining({
          errores: {
            devueltasEnBuenEstado:
              'Ingresa una cantidad entera entre cero y lo entregado.',
          },
        }),
      );
    },
  );
});
