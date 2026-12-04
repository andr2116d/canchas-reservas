import { leerUrlPublica } from './url-publica';

describe('URL pública', () => {
  it('fuera de producción usa la web local y quita la barra final', () => {
    expect(leerUrlPublica({})).toBe('http://localhost:3000');
    expect(
      leerUrlPublica({ URL_PUBLICA: 'https://laprevia.andr2116d.online/' }),
    ).toBe('https://laprevia.andr2116d.online');
  });

  it('en producción es obligatoria', () => {
    expect(() => leerUrlPublica({ NODE_ENV: 'production' })).toThrow(
      /URL_PUBLICA/,
    );
  });
});
