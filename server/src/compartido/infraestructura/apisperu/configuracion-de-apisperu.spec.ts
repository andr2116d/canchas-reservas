import {
  leerConfiguracionDeApisPeru,
  leerJsonDeApisPeru,
} from './configuracion-de-apisperu';

describe('leerConfiguracionDeApisPeru', () => {
  it('usa la URL pública por defecto y recorta barras finales', () => {
    expect(leerConfiguracionDeApisPeru({ APISPERU_TOKEN: 'clave' })).toEqual({
      url: 'https://dniruc.apisperu.com/api/v1',
      token: 'clave',
    });
    expect(
      leerConfiguracionDeApisPeru({
        APISPERU_TOKEN: 'clave',
        APISPERU_URL: 'https://dniruc.apisperu.com/api/v1///',
      }),
    ).toEqual({
      url: 'https://dniruc.apisperu.com/api/v1',
      token: 'clave',
    });
  });

  it('exige APISPERU_TOKEN y exige HTTPS fuera de desarrollo', () => {
    expect(() => leerConfiguracionDeApisPeru({})).toThrow(
      'Falta la variable de entorno APISPERU_TOKEN.',
    );
    expect(() =>
      leerConfiguracionDeApisPeru({
        NODE_ENV: 'production',
        APISPERU_TOKEN: 'clave',
        APISPERU_URL: 'http://dniruc.apisperu.com/api/v1',
      }),
    ).toThrow('APISPERU_URL debe usar HTTPS.');
  });
});

describe('leerJsonDeApisPeru', () => {
  it('acepta solo objetos JSON simples', () => {
    expect(leerJsonDeApisPeru('{"ruc":"20131312955"}')).toEqual({
      ruc: '20131312955',
    });
    expect(leerJsonDeApisPeru('[]')).toBeNull();
    expect(leerJsonDeApisPeru('null')).toBeNull();
    expect(leerJsonDeApisPeru('no-json')).toBeNull();
  });
});
