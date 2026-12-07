import { BaileysDeWhatsappAdapter } from './baileys-de-whatsapp.adapter';

describe('BaileysDeWhatsappAdapter', () => {
  it('envía la plantilla como texto con el enlace y devuelve el id del mensaje', async () => {
    const enviados: { numero: string; texto: string }[] = [];
    const conexion = {
      enviarTexto: (numero: string, texto: string) => {
        enviados.push({ numero, texto });
        return Promise.resolve('3EB0ABC');
      },
    };
    const adapter = new BaileysDeWhatsappAdapter(
      conexion,
      'https://laprevia.pe',
    );

    const resultado = await adapter.enviar({
      para: '51987654321',
      plantilla: 'laprevia_reserva_confirmada',
      parametros: ['Ana', '7K3Q9X', 'la Cancha 1', 'sábado a las 19:00'],
      ruta: 'inicio/mis-reservas/7K3Q9X',
    });

    expect(adapter.modo).toBe('BAILEYS');
    expect(resultado).toEqual({ codigo: '3EB0ABC' });
    expect(enviados[0].numero).toBe('51987654321');
    expect(enviados[0].texto).toMatch(
      /^Hola Ana, tu reserva 7K3Q9X está confirmada/,
    );
    expect(enviados[0].texto).toMatch(
      /Ver mi reserva: https:\/\/laprevia\.pe\/inicio\/mis-reservas\/7K3Q9X$/,
    );
  });

  it('si la conexión falla, lanza el error para reintentarlo', async () => {
    const adapter = new BaileysDeWhatsappAdapter(
      {
        enviarTexto: () =>
          Promise.reject(new Error('WhatsApp no está vinculado.')),
      },
      'https://laprevia.pe',
    );

    await expect(
      adapter.enviar({
        para: '519',
        plantilla: 'laprevia_reserva_confirmada',
        parametros: ['a', 'b', 'c', 'd'],
        ruta: 'x',
      }),
    ).rejects.toThrow('WhatsApp no está vinculado.');
  });
});
