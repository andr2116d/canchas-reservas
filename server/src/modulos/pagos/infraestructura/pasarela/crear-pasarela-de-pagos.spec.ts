import { crearPasarelaDePagos } from './crear-pasarela-de-pagos';

describe('crearPasarelaDePagos', () => {
  it('sin indicar otra, la demostración, sin credenciales para el navegador', () => {
    const pasarela = crearPasarelaDePagos({ NODE_ENV: 'development' });

    expect(pasarela.modo).toBe('DEMOSTRACION');
    expect(pasarela.credenciales).toBeNull();
  });

  it('con Culqi da al navegador solo la llave pública y la RSA de frontend, nunca la privada', () => {
    const pasarela = crearPasarelaDePagos({
      NODE_ENV: 'development',
      PASARELA_DE_PAGOS: 'culqi',
      CULQI_LLAVE_PUBLICA: 'pk_test_publica',
      CULQI_LLAVE_PRIVADA: 'sk_test_privada',
      CULQI_RSA_FRONTEND_ID: 'rsa-front',
      CULQI_RSA_FRONTEND_LLAVE_PUBLICA: 'PEM',
    });

    expect(pasarela.modo).toBe('CULQI');
    expect(pasarela.credenciales).toEqual({
      llavePublica: 'pk_test_publica',
      rsa: { id: 'rsa-front', llavePublica: 'PEM' },
      formulario: 'PROPIO',
    });
    expect(JSON.stringify(pasarela.credenciales)).not.toContain('sk_test');
  });

  it('permite seleccionar checkout custom desde el entorno', () => {
    const pasarela = crearPasarelaDePagos({
      PASARELA_DE_PAGOS: 'culqi',
      CULQI_LLAVE_PUBLICA: 'pk_test_publica',
      CULQI_LLAVE_PRIVADA: 'sk_test_privada',
      CULQI_FORMULARIO: 'checkout-custom',
    });

    expect(pasarela.credenciales).toEqual({
      llavePublica: 'pk_test_publica',
      rsa: null,
      formulario: 'CHECKOUT_CUSTOM',
    });
  });

  it('rechaza un formulario desconocido con Culqi', () => {
    expect(() => crearPasarelaDePagos({
      PASARELA_DE_PAGOS: 'culqi',
      CULQI_LLAVE_PUBLICA: 'pk_test_publica',
      CULQI_LLAVE_PRIVADA: 'sk_test_privada',
      CULQI_FORMULARIO: 'otro',
    })).toThrow('CULQI_FORMULARIO admite «propio» o «checkout-custom».');
  });

  it('con Culqi y sin sus llaves no arranca', () => {
    expect(() =>
      crearPasarelaDePagos({
        NODE_ENV: 'development',
        PASARELA_DE_PAGOS: 'culqi',
      }),
    ).toThrow('Falta la variable de entorno CULQI_LLAVE_PUBLICA.');
  });
});
