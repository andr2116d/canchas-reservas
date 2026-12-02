import { normalizarNombre } from './normalizar-nombre';

describe('normalizarNombre', () => {
  it('ignora mayúsculas, tildes y espacios', () => {
    expect(normalizarNombre('  La   Única ')).toBe('launica');
  });

  it('considera el mismo nombre uno con espacios y otro sin ellos', () => {
    expect(normalizarNombre('Cancha 123')).toBe(normalizarNombre('cancha123'));
  });

  it('considera iguales las formas de escribir número antes de una cifra', () => {
    const formas = [
      'Cancha N.º 2',
      'Cancha Nº 2',
      'Cancha N° 2',
      'Cancha No 2',
      'cancha no.2',
    ];

    expect(new Set(formas.map(normalizarNombre))).toEqual(
      new Set(['canchanº2']),
    );
  });

  it('no cambia una «no» que no va antes de una cifra', () => {
    expect(normalizarNombre('Cancha Norte')).toBe('canchanorte');
  });
});
