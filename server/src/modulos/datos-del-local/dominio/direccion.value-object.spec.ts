import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import { Direccion } from './direccion.value-object';

describe('Direccion', () => {
  it('acepta calle, número, interior y referencias comunes', () => {
    expect(
      Direccion.crear('Av. América Sur N.° 1234, Mz. B Lt. 5 - Int. 2').texto,
    ).toBe('Av. América Sur N.° 1234, Mz. B Lt. 5 - Int. 2');
  });

  it('quita espacios de más', () => {
    expect(Direccion.crear('  Jr.  Pizarro   410 ').texto).toBe(
      'Jr. Pizarro 410',
    );
  });

  it.each([
    ['', 'Ingresa la dirección.'],
    ['Av 1', 'La dirección debe tener al menos 5 caracteres.'],
    ['A'.repeat(151), 'La dirección no puede tener más de 150 caracteres.'],
    ['12345 678', 'La dirección debe tener letras.'],
    ['Av. Larco <b>123</b>', 'La dirección tiene caracteres no permitidos.'],
  ])('rechaza «%s»', (texto, mensaje) => {
    expect(() => Direccion.crear(texto)).toThrow(
      new ValorInvalidoError(mensaje),
    );
  });
});
