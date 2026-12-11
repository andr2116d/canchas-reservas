import { ApisPeruConsultaDeRucAdapter } from './apisperu-consulta-de-ruc.adapter';

const CONFIGURACION = {
  url: 'https://dniruc.apisperu.com/api/v1',
  token: 'token de prueba',
};

const ENCONTRADO = {
  ruc: '20131312955',
  razonSocial:
    'SUPERINTENDENCIA NACIONAL DE ADUANAS Y DE ADMINISTRACION TRIBUTARIA - SUNAT',
  estado: 'ACTIVO',
  condicion: 'HABIDO',
  direccion: 'AV. GARCILASO DE LA VEGA NRO. 1472 LIMA LIMA LIMA',
};

function unFetchQueResponde(estado: number, cuerpo: string) {
  const llamadas: { url: string; init: RequestInit }[] = [];
  const pedir = (url: URL, init?: RequestInit) => {
    llamadas.push({ url: url.href, init: init ?? {} });
    return Promise.resolve(new Response(cuerpo, { status: estado }));
  };
  return { pedir: pedir as typeof fetch, llamadas };
}

const consultaCon = (pedir: typeof fetch) =>
  new ApisPeruConsultaDeRucAdapter(CONFIGURACION, pedir);

describe('ApisPeruConsultaDeRucAdapter', () => {
  it('pide el RUC con el token y devuelve razón social, dirección, estado y condición', async () => {
    const { pedir, llamadas } = unFetchQueResponde(
      200,
      JSON.stringify(ENCONTRADO),
    );

    const resultado = await consultaCon(pedir).consultar('20131312955');

    expect(resultado).toEqual({
      tipo: 'encontrado',
      razonSocial: ENCONTRADO.razonSocial,
      direccion: ENCONTRADO.direccion,
      estado: 'ACTIVO',
      condicion: 'HABIDO',
    });
    expect(llamadas[0].url).toBe(
      'https://dniruc.apisperu.com/api/v1/ruc/20131312955?token=token+de+prueba',
    );
    expect(llamadas[0].init.method).toBe('GET');
  });

  it('acepta dirección y condición nulas como ocurre en RUC 10', async () => {
    const { pedir } = unFetchQueResponde(
      200,
      JSON.stringify({
        ruc: '10609940463',
        razonSocial: 'VARGAS VILLANUEVA JOHEL ANDREE',
        estado: 'ACTIVO',
        condicion: null,
        direccion: null,
      }),
    );

    expect(await consultaCon(pedir).consultar('10609940463')).toEqual({
      tipo: 'encontrado',
      razonSocial: 'VARGAS VILLANUEVA JOHEL ANDREE',
      direccion: null,
      estado: 'ACTIVO',
      condicion: null,
    });
  });

  it('un RUC que no existe responde no-encontrado', async () => {
    const { pedir } = unFetchQueResponde(
      200,
      '{"success":false,"message":"No se encontraron resultados."}',
    );

    expect(await consultaCon(pedir).consultar('20999999991')).toEqual({
      tipo: 'no-encontrado',
    });
  });

  it('con token rechazado o servicio caído responde no-disponible', async () => {
    for (const estado of [401, 429, 500]) {
      const { pedir } = unFetchQueResponde(
        estado,
        '{"message":"Token inválido."}',
      );

      expect(await consultaCon(pedir).consultar('20131312955')).toEqual({
        tipo: 'no-disponible',
      });
    }
  });

  it('descarta respuestas malformadas, de otro RUC o demasiado grandes', async () => {
    const respuestas = [
      'no es json',
      '[]',
      JSON.stringify({ ...ENCONTRADO, razonSocial: 7 }),
      JSON.stringify({ ...ENCONTRADO, estado: null }),
      JSON.stringify({ ...ENCONTRADO, ruc: '10609940463' }),
      JSON.stringify({ ...ENCONTRADO, razonSocial: 'X'.repeat(20_000) }),
    ];

    for (const cuerpo of respuestas) {
      const { pedir } = unFetchQueResponde(200, cuerpo);
      expect(await consultaCon(pedir).consultar('20131312955')).toEqual({
        tipo: 'no-disponible',
      });
    }
  });

  it('si el servicio no responde a tiempo devuelve no-disponible', async () => {
    const sinRespuesta = (() =>
      Promise.reject(
        new DOMException('tiempo agotado', 'TimeoutError'),
      )) as typeof fetch;

    expect(await consultaCon(sinRespuesta).consultar('20131312955')).toEqual({
      tipo: 'no-disponible',
    });
  });
});
