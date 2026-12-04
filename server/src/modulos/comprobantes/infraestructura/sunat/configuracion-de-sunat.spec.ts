import { leerConfiguracionDeSunat } from './configuracion-de-sunat';

const PEM = {
  SUNAT_CERTIFICADO:
    '-----BEGIN CERTIFICATE-----\\nAAA\\n-----END CERTIFICATE-----',
  SUNAT_LLAVE_PRIVADA:
    '-----BEGIN PRIVATE KEY-----\\nBBB\\n-----END PRIVATE KEY-----',
};

describe('Configuración de SUNAT', () => {
  it('fuera de producción, sin decir otra cosa, envía al servicio de pruebas con MODDATOS', () => {
    expect(
      leerConfiguracionDeSunat({ NODE_ENV: 'development', ...PEM }),
    ).toEqual({
      entorno: 'PRUEBAS',
      url: 'https://e-beta.sunat.gob.pe/ol-ti-itcpfegem-beta/billService',
      usuarioSol: 'MODDATOS',
      claveSol: 'MODDATOS',
      certificado:
        '-----BEGIN CERTIFICATE-----\nAAA\n-----END CERTIFICATE-----',
      llavePrivada:
        '-----BEGIN PRIVATE KEY-----\nBBB\n-----END PRIVATE KEY-----',
    });
  });

  it('sin certificado fuera de producción no emite comprobantes; en producción no arranca', () => {
    expect(leerConfiguracionDeSunat({ NODE_ENV: 'development' })).toBeNull();
    expect(() =>
      leerConfiguracionDeSunat({
        NODE_ENV: 'production',
        SUNAT_ENTORNO: 'pruebas',
      }),
    ).toThrow(/SUNAT_CERTIFICADO/);
  });

  it('en producción hay que decir el entorno; el real pide su dirección, usuario y clave SOL', () => {
    expect(() =>
      leerConfiguracionDeSunat({ NODE_ENV: 'production', ...PEM }),
    ).toThrow(/SUNAT_ENTORNO/);
    expect(() =>
      leerConfiguracionDeSunat({
        NODE_ENV: 'production',
        SUNAT_ENTORNO: 'produccion',
        ...PEM,
      }),
    ).toThrow(/SUNAT_URL_DE_ENVIO/);
    expect(
      leerConfiguracionDeSunat({
        NODE_ENV: 'production',
        SUNAT_ENTORNO: 'produccion',
        SUNAT_URL_DE_ENVIO: 'https://sunat.ejemplo/billService',
        SUNAT_USUARIO_SOL: 'USUARIO1',
        SUNAT_CLAVE_SOL: 'clave',
        ...PEM,
      }),
    ).toMatchObject({ entorno: 'PRODUCCION', usuarioSol: 'USUARIO1' });
  });

  it('rechaza un entorno que no conoce', () => {
    expect(() =>
      leerConfiguracionDeSunat({ SUNAT_ENTORNO: 'otro', ...PEM }),
    ).toThrow(/pruebas.*produccion/);
  });
});
