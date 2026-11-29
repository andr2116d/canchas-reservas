import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import {
  DISTRITOS_DE_TRUJILLO,
  leerDistrito,
  NOMBRE_DEL_DISTRITO,
} from './distrito';

describe('Distrito de Trujillo', () => {
  it('son los 11 distritos de la provincia de Trujillo, cada uno con su nombre', () => {
    expect(DISTRITOS_DE_TRUJILLO).toHaveLength(11);
    expect(NOMBRE_DEL_DISTRITO.VICTOR_LARCO_HERRERA).toBe(
      'Víctor Larco Herrera',
    );
  });

  it('lee un distrito de la lista', () => {
    expect(leerDistrito('HUANCHACO')).toBe('HUANCHACO');
  });

  it.each(['', 'MIRAFLORES', 'trujillo'])('rechaza «%s»', (valor) => {
    expect(() => leerDistrito(valor)).toThrow(
      new ValorInvalidoError('Elige un distrito de la provincia de Trujillo.'),
    );
  });
});
