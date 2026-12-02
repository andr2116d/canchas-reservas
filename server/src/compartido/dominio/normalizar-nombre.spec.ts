import { normalizarNombre } from './normalizar-nombre';

describe('normalizarNombre', () => {
  it('ignora mayúsculas, tildes y espacios', () => {
    expect(normalizarNombre('  La   Única ')).toBe('launica');
  });

  it('considera el mismo nombre uno con espacios y otro sin ellos', () => {
    expect(normalizarNombre('Cancha 123')).toBe(normalizarNombre('cancha123'));
  });
});
