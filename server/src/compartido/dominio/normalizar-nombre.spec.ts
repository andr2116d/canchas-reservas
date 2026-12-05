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
      new Set(['cancha2']),
    );
  });

  it('no cambia una «no» que no va antes de una cifra', () => {
    expect(normalizarNombre('Cancha Norte')).toBe('canchanorte');
  });

  it('considera el mismo número aunque lleve ceros a la izquierda', () => {
    const formas = ['Cancha 1', 'Cancha 01', 'Cancha 001', 'Cancha N.º 01'];

    expect(new Set(formas.slice(0, 3).map(normalizarNombre))).toEqual(
      new Set(['cancha1']),
    );
    expect(normalizarNombre(formas[3])).toBe(normalizarNombre('Cancha N.º 1'));
  });

  it('no quita los ceros que son parte del número', () => {
    expect(normalizarNombre('Cancha 10')).toBe('cancha10');
    expect(normalizarNombre('Cancha 0')).toBe('cancha0');
    expect(normalizarNombre('Cancha 100')).not.toBe(normalizarNombre('Cancha 1'));
  });

  it('distingue la ñ de la n, en mayúscula o minúscula, y aunque llegue descompuesta', () => {
    expect(normalizarNombre('La Peña')).not.toBe(normalizarNombre('La Pena'));
    expect(normalizarNombre('LA PEÑA')).toBe(normalizarNombre('la peña'));
    expect(normalizarNombre('La Pen\u0303a')).toBe(normalizarNombre('La Peña'));
    expect(normalizarNombre('Cañón')).toBe('cañon');
  });

  it('el número escrito con o sin abreviatura es el mismo', () => {
    const formas = [
      'Cancha 1',
      'Cancha N1',
      'cancha n 1',
      'Cancha N. 1',
      'Cancha Nro 1',
      'Cancha Nro. 1',
      'Cancha Núm. 1',
      'Cancha Número 1',
      'Cancha #1',
      'Cancha # 01',
    ];

    expect(new Set(formas.map(normalizarNombre))).toEqual(new Set(['cancha1']));
  });

  it('la n solo es número si va suelta antes de la cifra', () => {
    expect(normalizarNombre('Sartén 1')).toBe('sarten1');
    expect(normalizarNombre('Cancha Norte 1')).toBe('canchanorte1');
    expect(normalizarNombre('Cancha N')).toBe('canchan');
  });

  it('el guion y el guion bajo separan como un espacio', () => {
    expect(normalizarNombre('Cancha-1')).toBe(normalizarNombre('Cancha 1'));
    expect(normalizarNombre('la_peña-grande')).toBe(normalizarNombre('La Peña Grande'));
  });
});

