import JSZip from 'jszip';
import { enviarASunat } from './envio-a-sunat';

const CREDENCIALES = {
  url: 'https://e-beta.sunat.gob.pe/ol-ti-itcpfegem-beta/billService',
  usuario: '10609940463MODDATOS',
  clave: 'MODDATOS',
};

async function sobreConCdr(
  codigo: string,
  descripcion: string,
  notas: string[] = [],
) {
  const cdr = `<ar:ApplicationResponse><cbc:ResponseCode>${codigo}</cbc:ResponseCode><cbc:Description>${descripcion}</cbc:Description>${notas.map((nota) => `<cbc:Note>${nota}</cbc:Note>`).join('')}</ar:ApplicationResponse>`;
  const zip = new JSZip();
  zip.folder('dummy');
  zip.file('R-10609940463-03-B001-1.xml', cdr);
  const contenido = (await zip.generateAsync({ type: 'nodebuffer' })).toString(
    'base64',
  );
  return `<soap-env:Envelope><soap-env:Body><br:sendBillResponse><applicationResponse>${contenido}</applicationResponse></br:sendBillResponse></soap-env:Body></soap-env:Envelope>`;
}

const responder = (cuerpo: string, estado = 200) =>
  jest.fn<Promise<Response>, Parameters<typeof fetch>>(() =>
    Promise.resolve(new Response(cuerpo, { status: estado })),
  );

describe('Envío a SUNAT', () => {
  it('envía el XML en un ZIP con su nombre por sendBill, con usuario y clave SOL', async () => {
    const pedirHttp = responder(
      await sobreConCdr('0', 'La Boleta numero B001-1, ha sido aceptada'),
    );

    await enviarASunat(
      '10609940463-03-B001-1',
      '<Invoice/>',
      CREDENCIALES,
      pedirHttp,
    );

    const [url, pedido] = pedirHttp.mock.calls[0];
    expect(url).toBe(CREDENCIALES.url);
    const sobre = pedido?.body as string;
    expect(sobre).toContain(
      '<wsse:Username>10609940463MODDATOS</wsse:Username>',
    );
    expect(sobre).toContain('<fileName>10609940463-03-B001-1.zip</fileName>');
    const contenido = /<contentFile>([^<]+)<\/contentFile>/.exec(sobre)![1];
    const zip = await JSZip.loadAsync(Buffer.from(contenido, 'base64'));
    expect(await zip.file('10609940463-03-B001-1.xml')!.async('string')).toBe(
      '<Invoice/>',
    );
  });

  it('una constancia con código 0 es aceptada y guarda su CDR', async () => {
    const respuesta = await enviarASunat(
      '10609940463-03-B001-1',
      '<Invoice/>',
      CREDENCIALES,
      responder(
        await sobreConCdr('0', 'La Boleta numero B001-1, ha sido aceptada'),
      ),
    );

    expect(respuesta).toMatchObject({
      tipo: 'ACEPTADO',
      codigo: '0',
      descripcion: 'La Boleta numero B001-1, ha sido aceptada',
      observaciones: [],
    });
    expect(respuesta.tipo === 'ACEPTADO' && respuesta.cdr).toContain(
      '<cbc:ResponseCode>0</cbc:ResponseCode>',
    );
  });

  it('con observaciones (4000 en adelante) queda aceptada y las anota', async () => {
    const respuesta = await enviarASunat(
      'x',
      '<Invoice/>',
      CREDENCIALES,
      responder(
        await sobreConCdr('4252', 'Aceptada con observaciones', [
          '4252 - El dato ingresado no cumple con el formato',
        ]),
      ),
    );

    expect(respuesta).toMatchObject({
      tipo: 'ACEPTADO',
      codigo: '4252',
      observaciones: ['4252 - El dato ingresado no cumple con el formato'],
    });
  });

  it('un código de 2000 a 3999 es un rechazo', async () => {
    const respuesta = await enviarASunat(
      'x',
      '<Invoice/>',
      CREDENCIALES,
      responder(
        await sobreConCdr('2047', 'El comprobante debe tener un emisor'),
      ),
    );

    expect(respuesta).toMatchObject({
      tipo: 'RECHAZADO',
      codigo: '2047',
      descripcion: 'El comprobante debe tener un emisor',
    });
  });

  it('una excepción de SUNAT (soap Fault) no es una respuesta: se vuelve a enviar después', async () => {
    const falla =
      '<soap-env:Envelope><soap-env:Body><soap-env:Fault><faultcode>soap-env:Client.0111</faultcode><faultstring>No tiene el perfil para enviar comprobantes electronicos</faultstring></soap-env:Fault></soap-env:Body></soap-env:Envelope>';

    const respuesta = await enviarASunat(
      'x',
      '<Invoice/>',
      CREDENCIALES,
      responder(falla, 500),
    );

    expect(respuesta).toEqual({
      tipo: 'EXCEPCION',
      codigo: '0111',
      descripcion: 'No tiene el perfil para enviar comprobantes electronicos',
    });
  });

  it('sin respuesta de SUNAT también es una excepción', async () => {
    const pedirHttp = jest.fn<Promise<Response>, Parameters<typeof fetch>>(() =>
      Promise.reject(new Error('timeout')),
    );

    await expect(
      enviarASunat('x', '<Invoice/>', CREDENCIALES, pedirHttp),
    ).resolves.toEqual({
      tipo: 'EXCEPCION',
      codigo: null,
      descripcion: 'SUNAT no respondió.',
    });
  });
});
