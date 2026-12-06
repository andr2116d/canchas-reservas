import { ApisPeruConsultaDeDniAdapter } from './apisperu-consulta-de-dni.adapter';

const CONFIGURACION = {
  url: 'https://dniruc.apisperu.com/api/v1',
  token: 'token de prueba',
};

const ENCONTRADO = {
  dni: '45678912',
  nombres: 'VALERIA',
  apellidoPaterno: 'LEON',
  apellidoMaterno: 'PAREDES',
  codVerifica: '3',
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
  new ApisPeruConsultaDeDniAdapter(CONFIGURACION, pedir);

describe('ApisPeruConsultaDeDniAdapter', () => {
  it('pide el DNI con el token y da sus nombres y apellidos, sin el dígito verificador', async () => {
    const { pedir, llamadas } = unFetchQueResponde(
      200,
      JSON.stringify(ENCONTRADO),
    );

    const resultado = await consultaCon(pedir).consultar('45678912');

    expect(resultado).toEqual({
      tipo: 'encontrado',
      nombres: 'VALERIA',
      apellidoPaterno: 'LEON',
      apellidoMaterno: 'PAREDES',
    });
    expect(llamadas[0].url).toBe(
      'https://dniruc.apisperu.com/api/v1/dni/45678912?token=token+de+prueba',
    );
    expect(llamadas[0].init.method).toBe('GET');
  });

  it('un DNI que no está en el registro no se encuentra', async () => {
    const { pedir } = unFetchQueResponde(
      200,
      '{"success":false,"message":"No se encontraron resultados."}',
    );

    expect(await consultaCon(pedir).consultar('45678912')).toEqual({
      tipo: 'no-encontrado',
    });
  });

  it('con el token rechazado o el servicio caído la consulta no está disponible', async () => {
    for (const estado of [401, 429, 500]) {
      const { pedir } = unFetchQueResponde(
        estado,
        '{"message":"Token inválido."}',
      );

      expect(await consultaCon(pedir).consultar('45678912')).toEqual({
        tipo: 'no-disponible',
      });
    }
  });

  it('una respuesta que no es la esperada no se usa', async () => {
    const respuestas = [
      'no es json',
      '[]',
      JSON.stringify({ ...ENCONTRADO, nombres: 7 }),
      JSON.stringify({ ...ENCONTRADO, dni: '11111111' }),
      JSON.stringify({ ...ENCONTRADO, nombres: 'X'.repeat(20_000) }),
    ];

    for (const cuerpo of respuestas) {
      const { pedir } = unFetchQueResponde(200, cuerpo);
      expect(await consultaCon(pedir).consultar('45678912')).toEqual({
        tipo: 'no-disponible',
      });
    }
  });

  it('si el servicio no responde a tiempo la consulta no está disponible', async () => {
    const sinRespuesta = (() =>
      Promise.reject(
        new DOMException('tiempo agotado', 'TimeoutError'),
      )) as typeof fetch;

    expect(await consultaCon(sinRespuesta).consultar('45678912')).toEqual({
      tipo: 'no-disponible',
    });
  });
});
