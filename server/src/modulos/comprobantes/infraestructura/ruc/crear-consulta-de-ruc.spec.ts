import { ApisPeruConsultaDeRucAdapter } from './apisperu-consulta-de-ruc.adapter';
import { crearConsultaDeRuc } from './crear-consulta-de-ruc';
import { SinConsultaDeRucAdapter } from './sin-consulta-de-ruc.adapter';

describe('crearConsultaDeRuc', () => {
  it('sin proveedor configurado no consulta afuera', async () => {
    const consulta = crearConsultaDeRuc({ NODE_ENV: 'production' });

    expect(consulta).toBeInstanceOf(SinConsultaDeRucAdapter);
    expect(await consulta.consultar('20131312955')).toEqual({
      tipo: 'no-disponible',
    });
  });

  it('reutiliza CONSULTA_DE_DNI=apisperu cuando CONSULTA_DE_RUC no se define', () => {
    const consulta = crearConsultaDeRuc({
      CONSULTA_DE_DNI: 'apisperu',
      APISPERU_TOKEN: 'token',
    });

    expect(consulta).toBeInstanceOf(ApisPeruConsultaDeRucAdapter);
  });

  it('permite apagar CONSULTA_DE_RUC aunque CONSULTA_DE_DNI esté en apisperu', () => {
    const consulta = crearConsultaDeRuc({
      CONSULTA_DE_DNI: 'apisperu',
      CONSULTA_DE_RUC: 'ninguna',
      APISPERU_TOKEN: 'token',
    });

    expect(consulta).toBeInstanceOf(SinConsultaDeRucAdapter);
  });

  it('rechaza un proveedor desconocido y exige HTTPS fuera de desarrollo', () => {
    expect(() => crearConsultaDeRuc({ CONSULTA_DE_RUC: 'otro' })).toThrow(
      'CONSULTA_DE_RUC admite «ninguna» o «apisperu».',
    );
    expect(() =>
      crearConsultaDeRuc({
        NODE_ENV: 'production',
        CONSULTA_DE_RUC: 'apisperu',
        APISPERU_TOKEN: 'token',
        APISPERU_URL: 'http://dniruc.apisperu.com/api/v1',
      }),
    ).toThrow('APISPERU_URL debe usar HTTPS.');
  });
});
