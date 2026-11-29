import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import { Ruc } from './ruc.value-object';

describe('Ruc', () => {
  it.each(['20131312955', '10467793549', '20100190797'])(
    'acepta un RUC con su dígito verificador: %s',
    (numero) => {
      expect(Ruc.crear(numero).numero).toBe(numero);
    },
  );

  it('quita los espacios de los bordes', () => {
    expect(Ruc.crear(' 20131312955 ').numero).toBe('20131312955');
  });

  it.each([
    ['', 'Ingresa el RUC.'],
    ['2013131295A', 'El RUC solo tiene números.'],
    ['2013131295', 'El RUC tiene 11 dígitos.'],
    ['201313129551', 'El RUC tiene 11 dígitos.'],
    ['30131312955', 'El RUC empieza con 10, 15, 16, 17 o 20.'],
    ['20131312954', 'El RUC no es válido: revisa sus dígitos.'],
  ])('rechaza «%s»', (numero, mensaje) => {
    expect(() => Ruc.crear(numero)).toThrow(new ValorInvalidoError(mensaje));
  });
});
