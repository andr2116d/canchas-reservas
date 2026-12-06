import { ApisPeruConsultaDeDniAdapter } from './apisperu-consulta-de-dni.adapter';
import { crearConsultaDeDni } from './crear-consulta-de-dni';
import { SinConsultaDeDniAdapter } from './sin-consulta-de-dni.adapter';

describe('crearConsultaDeDni', () => {
  it('sin indicarla no consulta afuera: quien se registra escribe sus nombres', async () => {
    const consulta = crearConsultaDeDni({ NODE_ENV: 'production' });

    expect(consulta).toBeInstanceOf(SinConsultaDeDniAdapter);
    expect(await consulta.consultar('45678912')).toEqual({
      tipo: 'no-disponible',
    });
  });

  it('con APIs Perú usa su token y su dirección pública por defecto', () => {
    const consulta = crearConsultaDeDni({
      CONSULTA_DE_DNI: 'apisperu',
      APISPERU_TOKEN: 'token',
    });

    expect(consulta).toBeInstanceOf(ApisPeruConsultaDeDniAdapter);
  });

  it('con APIs Perú exige el token', () => {
    expect(() => crearConsultaDeDni({ CONSULTA_DE_DNI: 'apisperu' })).toThrow(
      'Falta la variable de entorno APISPERU_TOKEN.',
    );
  });

  it('en producción solo habla con APIs Perú por HTTPS', () => {
    const entorno = {
      NODE_ENV: 'production',
      CONSULTA_DE_DNI: 'apisperu',
      APISPERU_TOKEN: 'token',
      APISPERU_URL: 'http://dniruc.apisperu.com/api/v1',
    };

    expect(() => crearConsultaDeDni(entorno)).toThrow(
      'APISPERU_URL debe usar HTTPS.',
    );
  });

  it('rechaza un proveedor que no conoce', () => {
    expect(() => crearConsultaDeDni({ CONSULTA_DE_DNI: 'reniec' })).toThrow(
      'CONSULTA_DE_DNI admite «ninguna» o «apisperu».',
    );
  });
});
