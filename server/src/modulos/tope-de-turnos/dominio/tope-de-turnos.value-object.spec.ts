import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import { TopeDeTurnos } from './tope-de-turnos.value-object';

describe('TopeDeTurnos', () => {
  it.each([
    ['1', 1],
    ['4', 4],
    ['24', 24],
    [' 12 ', 12],
  ])('acepta «%s» turnos seguidos', (texto, valor) => {
    expect(TopeDeTurnos.crear(texto).valor).toBe(valor);
  });

  it('pide el tope si llega vacío', () => {
    expect(() => TopeDeTurnos.crear('   ')).toThrow(
      new ValorInvalidoError('Ingresa cuántos turnos seguidos.'),
    );
  });

  it.each([
    '0',
    '25',
    '100',
    '-1',
    '2.5',
    '2,0',
    '04',
    'cuatro',
    '1e1',
    '４',
    '9'.repeat(400),
  ])('rechaza «%s»: solo un entero de 1 a 24', (texto) => {
    expect(() => TopeDeTurnos.crear(texto)).toThrow(
      new ValorInvalidoError('Usa un número entero de turnos, de 1 a 24.'),
    );
  });

  it('sin tope guardado rigen 4 turnos', () => {
    expect(TopeDeTurnos.porDefecto().valor).toBe(4);
  });

  it('compara por valor', () => {
    expect(TopeDeTurnos.crear('4').igualA(TopeDeTurnos.restaurar(4))).toBe(
      true,
    );
    expect(TopeDeTurnos.crear('4').igualA(TopeDeTurnos.restaurar(3))).toBe(
      false,
    );
  });
});
