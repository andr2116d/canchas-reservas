import { CloudApiDeMetaAdapter } from './cloud-api-de-meta';

const CONFIGURACION = {
  idDelNumero: '1495941346929354',
  token: 'token-de-prueba',
  version: 'v27.0',
};
const MENSAJE = {
  para: '51952298729',
  plantilla: 'laprevia_check_in',
  parametros: ['Ana', '19:00', 'la Cancha 1', '7K3Q9X'],
  ruta: 'inicio/mis-reservas/7K3Q9X',
};

const responder = (cuerpo: object, estado = 200) =>
  jest.fn<Promise<Response>, Parameters<typeof fetch>>(() =>
    Promise.resolve(new Response(JSON.stringify(cuerpo), { status: estado })),
  );

describe('Cloud API de Meta', () => {
  it('envía la plantilla en español con sus parámetros y la ruta del botón, con el token', async () => {
    const pedirHttp = responder({ messages: [{ id: 'wamid.HBgL' }] });

    const enviado = await new CloudApiDeMetaAdapter(
      CONFIGURACION,
      pedirHttp,
    ).enviar(MENSAJE);

    expect(enviado).toEqual({ codigo: 'wamid.HBgL' });
    const [url, pedido] = pedirHttp.mock.calls[0];
    expect(url).toBe(
      'https://graph.facebook.com/v27.0/1495941346929354/messages',
    );
    expect(pedido?.headers).toMatchObject({
      Authorization: 'Bearer token-de-prueba',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(pedido?.body as string)).toEqual({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: '51952298729',
      type: 'template',
      template: {
        name: 'laprevia_check_in',
        language: { code: 'es' },
        components: [
          {
            type: 'body',
            parameters: MENSAJE.parametros.map((text) => ({
              type: 'text',
              text,
            })),
          },
          {
            type: 'button',
            sub_type: 'url',
            index: '0',
            parameters: [{ type: 'text', text: 'inicio/mis-reservas/7K3Q9X' }],
          },
        ],
      },
    });
  });

  it('usa el código tanto en el texto como en el botón de la plantilla de autenticación', async () => {
    const pedirHttp = responder({ messages: [{ id: 'wamid.HBgL' }] });

    await new CloudApiDeMetaAdapter(CONFIGURACION, pedirHttp).enviar({
      ...MENSAJE,
      plantilla: 'codigo_vincular_reservas',
      parametros: ['000123'],
      ruta: '',
      autenticacion: true,
    });

    expect(
      JSON.parse(pedirHttp.mock.calls[0][1]?.body as string),
    ).toMatchObject({
      template: {
        name: 'codigo_vincular_reservas',
        components: [
          { type: 'body', parameters: [{ type: 'text', text: '000123' }] },
          {
            type: 'button',
            index: '0',
            parameters: [{ type: 'text', text: '000123' }],
          },
        ],
      },
    });
  });

  it('si Meta lo rechaza, lanza su mensaje con el código', async () => {
    const pedirHttp = responder(
      {
        error: {
          message: 'Recipient phone number not in allowed list',
          code: 131030,
        },
      },
      400,
    );

    await expect(
      new CloudApiDeMetaAdapter(CONFIGURACION, pedirHttp).enviar(MENSAJE),
    ).rejects.toThrow(
      'Meta rechazó el mensaje (131030): Recipient phone number not in allowed list',
    );
  });

  it('sin respuesta clara de Meta, lanza un error para reintentarlo', async () => {
    const pedirHttp = jest.fn<Promise<Response>, Parameters<typeof fetch>>(() =>
      Promise.reject(new Error('timeout')),
    );

    await expect(
      new CloudApiDeMetaAdapter(CONFIGURACION, pedirHttp).enviar(MENSAJE),
    ).rejects.toThrow('Meta no respondió.');
  });
});
