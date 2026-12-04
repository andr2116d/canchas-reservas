import { leerConfiguracionDeCulqi } from './configuracion-de-culqi';

const PEM = '-----BEGIN PUBLIC KEY-----\\nMIIB\\n-----END PUBLIC KEY-----';
const enDesarrollo = (extra: Record<string, string> = {}) => ({
  NODE_ENV: 'development',
  CULQI_LLAVE_PUBLICA: 'pk_test_abc',
  CULQI_LLAVE_PRIVADA: 'sk_test_abc',
  ...extra,
});

describe('leerConfiguracionDeCulqi', () => {
  it('lee las llaves y, si están, las RSA de backend y de frontend con sus saltos de línea', () => {
    const configuracion = leerConfiguracionDeCulqi(
      enDesarrollo({
        CULQI_RSA_BACKEND_ID: 'id-backend',
        CULQI_RSA_BACKEND_LLAVE_PUBLICA: PEM,
      }),
    );

    expect(configuracion).toEqual({
      llavePublica: 'pk_test_abc',
      llavePrivada: 'sk_test_abc',
      rsaBackend: {
        id: 'id-backend',
        llavePublica:
          '-----BEGIN PUBLIC KEY-----\nMIIB\n-----END PUBLIC KEY-----',
      },
      rsaFrontend: undefined,
    });
  });

  it('sin llave RSA envía sin ese cifrado (HTTPS igual)', () => {
    expect(leerConfiguracionDeCulqi(enDesarrollo()).rsaBackend).toBeUndefined();
  });

  it('exige las dos llaves de la API', () => {
    expect(() =>
      leerConfiguracionDeCulqi({
        NODE_ENV: 'development',
        CULQI_LLAVE_PUBLICA: 'pk_test_abc',
      }),
    ).toThrow('Falta la variable de entorno CULQI_LLAVE_PRIVADA.');
  });

  it('rechaza llaves cambiadas de lugar o que no son de Culqi', () => {
    expect(() =>
      leerConfiguracionDeCulqi(
        enDesarrollo({ CULQI_LLAVE_PUBLICA: 'sk_test_abc' }),
      ),
    ).toThrow('CULQI_LLAVE_PUBLICA debe empezar con pk_test_ o pk_live_.');
  });

  it('fuera de producción no acepta llaves live: cobrarían dinero real', () => {
    expect(() =>
      leerConfiguracionDeCulqi(
        enDesarrollo({
          CULQI_LLAVE_PUBLICA: 'pk_live_abc',
          CULQI_LLAVE_PRIVADA: 'sk_live_abc',
        }),
      ),
    ).toThrow(
      'Fuera de producción solo se usan las llaves de prueba de Culqi (pk_test_ y sk_test_).',
    );
  });

  it('en producción no acepta llaves de prueba', () => {
    expect(() =>
      leerConfiguracionDeCulqi({ ...enDesarrollo(), NODE_ENV: 'production' }),
    ).toThrow(
      'En producción se usan las llaves live de Culqi (pk_live_ y sk_live_).',
    );
  });

  it('una llave RSA a medias (id sin llave o al revés) es un error de configuración', () => {
    expect(() =>
      leerConfiguracionDeCulqi(
        enDesarrollo({ CULQI_RSA_BACKEND_ID: 'id-backend' }),
      ),
    ).toThrow('Falta la variable de entorno CULQI_RSA_BACKEND_LLAVE_PUBLICA.');
  });
});
