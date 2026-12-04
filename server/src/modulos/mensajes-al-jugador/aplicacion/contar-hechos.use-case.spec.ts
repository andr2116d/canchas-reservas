import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import {
  MensajesAlJugadorEnMemoria,
  unHechoPorContar,
} from '../../../../test/mensajes-al-jugador/dobles/mensajes-en-memoria';
import { ContarHechosUseCase } from './contar-hechos.use-case';

function preparar(
  hechos = [unHechoPorContar()],
  destinoDePrueba: string | null = null,
  whatsappFalla = false,
) {
  const mensajes = new MensajesAlJugadorEnMemoria(hechos);
  const correos: { para: string; asunto: string; html: string }[] = [];
  const enviados: string[] = [];
  const caso = new ContarHechosUseCase({
    mensajes,
    correo: {
      ejecutar: (correo) => Promise.resolve(void correos.push(correo)),
    },
    whatsapp: {
      modo: 'META',
      enviar: (mensaje) => {
        if (whatsappFalla)
          return Promise.reject(new Error('Meta no respondió.'));
        enviados.push(`${mensaje.plantilla} a ${mensaje.para}`);
        return Promise.resolve({ codigo: `wamid.${enviados.length}` });
      },
    },
    reloj: new RelojDePrueba(new Date('2026-12-05T20:00:00Z')),
    urlPublica: 'https://laprevia.andr2116d.online',
    destinoDePrueba,
  });
  return { caso, mensajes, correos, enviados };
}

describe('ContarHechosUseCase', () => {
  it('cuenta cada hecho por correo y, si aceptó, por WhatsApp, una sola vez', async () => {
    const { caso, correos, enviados } = preparar();

    await caso.ejecutar();
    await caso.ejecutar();

    expect(correos).toHaveLength(1);
    expect(correos[0]).toMatchObject({
      para: 'ana@correo.pe',
      asunto: 'Tu reserva 7K3Q9X está confirmada',
    });
    expect(correos[0].html).toContain(
      'href="https://laprevia.andr2116d.online/inicio/mis-reservas/7K3Q9X"',
    );
    expect(enviados).toEqual(['laprevia_reserva_confirmada a 51987654321']);
  });

  it('sin permiso de WhatsApp solo manda el correo', async () => {
    const { caso, correos, enviados } = preparar([
      unHechoPorContar({
        destinatario: { correo: 'ana@correo.pe', whatsapp: null },
      }),
    ]);

    await caso.ejecutar();

    expect(correos).toHaveLength(1);
    expect(enviados).toEqual([]);
  });

  it('con un destino de prueba, todo WhatsApp va a ese número', async () => {
    const { caso, enviados } = preparar(undefined, '51900000000');

    await caso.ejecutar();

    expect(enviados).toEqual(['laprevia_reserva_confirmada a 51900000000']);
  });

  it('si WhatsApp falla, queda en la bandeja para reintentarlo y el correo igual sale', async () => {
    const { caso, mensajes, correos } = preparar(undefined, null, true);

    await caso.ejecutar();

    expect(correos).toHaveLength(1);
    expect(mensajes.bandeja[0]).toMatchObject({
      estado: 'PENDIENTE',
      intentos: 1,
      ultimoError: 'Meta no respondió.',
    });
  });
});
