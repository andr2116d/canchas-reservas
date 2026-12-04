import { leerModoDeLaPasarela } from './modo-de-la-pasarela';

describe('leerModoDeLaPasarela', () => {
  it('fuera de producción usa la demostración si no se indica otra', () => {
    expect(leerModoDeLaPasarela({ NODE_ENV: 'development' })).toBe(
      'DEMOSTRACION',
    );
  });

  it('en producción la pasarela se indica siempre', () => {
    expect(() => leerModoDeLaPasarela({ NODE_ENV: 'production' })).toThrow(
      'Falta la variable de entorno PASARELA_DE_PAGOS.',
    );
    expect(
      leerModoDeLaPasarela({
        NODE_ENV: 'production',
        PASARELA_DE_PAGOS: 'demostracion',
      }),
    ).toBe('DEMOSTRACION');
  });

  it('con «culqi» cobra con Culqi', () => {
    expect(
      leerModoDeLaPasarela({
        NODE_ENV: 'development',
        PASARELA_DE_PAGOS: 'culqi',
      }),
    ).toBe('CULQI');
  });

  it('no arranca con una pasarela que no existe', () => {
    expect(() =>
      leerModoDeLaPasarela({
        NODE_ENV: 'production',
        PASARELA_DE_PAGOS: 'otra',
      }),
    ).toThrow('PASARELA_DE_PAGOS admite «demostracion» o «culqi».');
  });
});
