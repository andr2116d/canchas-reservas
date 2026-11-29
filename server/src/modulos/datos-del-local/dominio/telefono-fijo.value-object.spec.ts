import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import { TelefonoFijo } from './telefono-fijo.value-object';

describe('TelefonoFijo', () => {
  it.each(['044123456', '014567890'])(
    'acepta un fijo con código de ciudad: %s',
    (numero) => {
      expect(TelefonoFijo.crear(numero).numero).toBe(numero);
    },
  );

  it.each([
    ['', 'Ingresa el teléfono fijo.'],
    ['04412345a', 'El teléfono fijo solo debe contener números.'],
    ['944123456', 'El teléfono fijo empieza con el código de ciudad: 0.'],
    ['04412345', 'El teléfono fijo tiene 9 dígitos con el código de ciudad.'],
  ])('rechaza «%s»', (numero, mensaje) => {
    expect(() => TelefonoFijo.crear(numero)).toThrow(
      new ValorInvalidoError(mensaje),
    );
  });
});
