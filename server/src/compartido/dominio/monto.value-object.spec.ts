import { ValorInvalidoError } from './valor-invalido.error';
import { Monto } from './monto.value-object';

describe('Monto', () => {
  it.each([
    ['50', 5000],
    ['49.90', 4990],
    ['49,9', 4990],
    [' 100 ', 10000],
    ['0.50', 50],
  ])('lee «%s» como %i céntimos', (texto, centimos) => {
    expect(Monto.crear(texto).centimos).toBe(centimos);
  });

  it.each([
    ['', 'Ingresa el monto.'],
    ['0', 'El monto debe ser mayor que cero.'],
    ['0.00', 'El monto debe ser mayor que cero.'],
    ['-10', 'Ingresa el monto en soles, por ejemplo 50 o 49.90.'],
    ['cincuenta', 'Ingresa el monto en soles, por ejemplo 50 o 49.90.'],
    ['1e3', 'Ingresa el monto en soles, por ejemplo 50 o 49.90.'],
    ['49.999', 'Usa como máximo dos decimales.'],
    ['100000', 'El monto no puede pasar de S/ 99999.99.'],
  ])('rechaza «%s»: %s', (texto, mensaje) => {
    expect(() => Monto.crear(texto)).toThrow(new ValorInvalidoError(mensaje));
  });

  it('se muestra en soles con dos decimales', () => {
    expect(Monto.crear('49.9').enSoles()).toBe('49.90');
    expect(Monto.desdeCentimos(8333).enSoles()).toBe('83.33');
  });

  it.each([
    [8333, '83.30', '83.40'],
    [8339, '83.30', '83.40'],
    [8330, '83.30', '83.30'],
    [5, '0.00', '0.10'],
  ])(
    'redondea %i céntimos a 10 céntimos: hacia abajo %s y hacia arriba %s',
    (centimos, abajo, arriba) => {
      const monto = Monto.desdeCentimos(centimos);

      expect(monto.haciaAbajo().enSoles()).toBe(abajo);
      expect(monto.haciaArriba().enSoles()).toBe(arriba);
    },
  );

  it('un precio cobrable acepta múltiplos de 10 céntimos', () => {
    expect(Monto.crearCobrable('49.90').centimos).toBe(4990);
    expect(Monto.crearCobrable('12.5').centimos).toBe(1250);
  });

  it('un precio cobrable rechaza céntimos que no se pueden dar en efectivo', () => {
    expect(() => Monto.crearCobrable('12.55')).toThrow(
      new ValorInvalidoError(
        'Usa múltiplos de 10 céntimos, por ejemplo 12.50: se tiene que poder cobrar en efectivo.',
      ),
    );
  });

  it('un precio cobrable valida igual que cualquier monto', () => {
    expect(() => Monto.crearCobrable('0')).toThrow(
      new ValorInvalidoError('El monto debe ser mayor que cero.'),
    );
  });
});
