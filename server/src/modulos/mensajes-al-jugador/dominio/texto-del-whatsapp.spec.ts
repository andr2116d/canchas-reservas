import { textoDelWhatsapp } from './texto-del-whatsapp';

describe('textoDelWhatsapp', () => {
  it('arma el texto de la plantilla con sus datos y el enlace de su botón', () => {
    const texto = textoDelWhatsapp(
      {
        plantilla: 'laprevia_reserva_confirmada',
        parametros: [
          'Ana',
          '7K3Q9X',
          'la Cancha 1',
          'sábado 5 de diciembre a las 19:00',
        ],
        ruta: 'inicio/mis-reservas/7K3Q9X',
      },
      'https://laprevia.andr2116d.online',
    );

    expect(texto).toBe(
      'Hola Ana, tu reserva 7K3Q9X está confirmada: la Cancha 1 el sábado 5 de diciembre a las 19:00. Tu comprobante está en el detalle de la reserva.\n\n' +
        'Ver mi reserva: https://laprevia.andr2116d.online/inicio/mis-reservas/7K3Q9X',
    );
  });

  it('no deja un espacio de dato sin llenar ni acepta una plantilla que no existe', () => {
    expect(() =>
      textoDelWhatsapp(
        {
          plantilla: 'laprevia_reserva_confirmada',
          parametros: ['Ana'],
          ruta: 'x',
        },
        'https://laprevia.pe',
      ),
    ).toThrow('Faltan datos para la plantilla laprevia_reserva_confirmada.');
    expect(() =>
      textoDelWhatsapp(
        { plantilla: 'otra', parametros: [], ruta: 'x' },
        'https://laprevia.pe',
      ),
    ).toThrow('No existe la plantilla otra.');
  });
});
