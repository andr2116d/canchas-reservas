import { esQrDeCulqi, traerImagenDelQr } from './imagen-del-qr';

const QR =
  'https://niubizqr.pagoefectivo.pe/C0452680-4DDC-4B95-9BAF-3CAEA46F08B3.png';
const PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3,
]);

const responder = (cuerpo: Buffer, estado = 200) =>
  jest.fn<Promise<Response>, Parameters<typeof fetch>>(() =>
    Promise.resolve(new Response(new Uint8Array(cuerpo), { status: estado })),
  );

describe('Imagen del QR de Culqi', () => {
  it.each([
    [QR, true],
    ['http://niubizqr.pagoefectivo.pe/a.png', false],
    ['https://niubizqr.pagoefectivo.pe.otro.pe/a.png', false],
    ['https://usuario@niubizqr.pagoefectivo.pe/a.png', false],
    ['https://niubizqr.pagoefectivo.pe:8443/a.png', false],
    ['https://169.254.169.254/latest', false],
    [42, false],
  ])('%s es un QR de Culqi: %s', (direccion, esperado) => {
    expect(esQrDeCulqi(direccion)).toBe(esperado);
  });

  it('trae el PNG sin seguir redirecciones y con un tiempo límite', async () => {
    const pedirHttp = responder(PNG);

    const imagen = await traerImagenDelQr(QR, pedirHttp);

    expect(imagen).toEqual({ tipo: 'image/png', contenido: PNG });
    expect(pedirHttp).toHaveBeenCalledWith(
      QR,
      expect.objectContaining({
        redirect: 'error',
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it('no pide nada fuera de la dirección de Culqi', async () => {
    const pedirHttp = responder(PNG);

    await expect(
      traerImagenDelQr('https://169.254.169.254/latest', pedirHttp),
    ).rejects.toThrow('El QR no es de Culqi.');
    expect(pedirHttp).not.toHaveBeenCalled();
  });

  it('rechaza lo que no es un PNG, una respuesta fallida o una imagen demasiado grande', async () => {
    await expect(
      traerImagenDelQr(QR, responder(Buffer.from('<html>'))),
    ).rejects.toThrow('Culqi no dio la imagen del QR.');
    await expect(traerImagenDelQr(QR, responder(PNG, 404))).rejects.toThrow(
      'Culqi no dio la imagen del QR.',
    );
    const enorme = Buffer.concat([PNG, Buffer.alloc(600_000)]);
    await expect(traerImagenDelQr(QR, responder(enorme))).rejects.toThrow(
      'Culqi no dio la imagen del QR.',
    );
  });
});
