import {
  AlmacenEnMemoria,
  baileysFalso,
  CERRADA_POR_WHATSAPP,
  REINICIO_PEDIDO,
} from '../../../../../../test/mensajes-al-jugador/dobles/baileys-falso';
import { ConexionDeBaileys } from './conexion-de-baileys';

function vinculada() {
  const almacen = new AlmacenEnMemoria();
  almacen.valores.set('creds', JSON.stringify({ registered: true }));
  return almacen;
}

describe('ConexionDeBaileys', () => {
  it('sin un número vinculado no se conecta y dice cómo vincularlo', async () => {
    const { cargar, sockets } = baileysFalso();
    const conexion = new ConexionDeBaileys(new AlmacenEnMemoria(), cargar);

    await expect(conexion.enviarTexto('51987654321', 'Hola')).rejects.toThrow(
      'WhatsApp no está vinculado: corre npm run whatsapp:vincular.',
    );
    expect(sockets).toHaveLength(0);
  });

  it('envía el texto al número y reusa la conexión abierta', async () => {
    const { cargar, sockets } = baileysFalso();
    const conexion = new ConexionDeBaileys(vinculada(), cargar);

    const primero = await conexion.enviarTexto('51987654321', 'Hola');
    await conexion.enviarTexto('51911111111', 'Chau');

    expect(primero).toBe('mensaje-1');
    expect(sockets).toHaveLength(1);
    expect(sockets[0].enviados).toEqual([
      { jid: '51987654321@s.whatsapp.net', texto: 'Hola' },
      { jid: '51911111111@s.whatsapp.net', texto: 'Chau' },
    ]);
    expect(sockets[0].opciones).toMatchObject({
      markOnlineOnConnect: false,
      syncFullHistory: false,
    });
  });

  it('si WhatsApp pide reiniciar, se vuelve a conectar', async () => {
    let creados = 0;
    const { cargar, sockets } = baileysFalso((s) =>
      setImmediate(() =>
        ++creados === 1
          ? s.cerrar(REINICIO_PEDIDO)
          : s.cambiar({ connection: 'open' }),
      ),
    );

    await new ConexionDeBaileys(vinculada(), cargar).enviarTexto(
      '51987654321',
      'Hola',
    );

    expect(sockets).toHaveLength(2);
    expect(sockets[1].enviados).toHaveLength(1);
  });

  it('si WhatsApp cerró la sesión del número, la borra y pide vincularlo otra vez', async () => {
    const almacen = vinculada();
    const { cargar } = baileysFalso((s) =>
      setImmediate(() => s.cerrar(CERRADA_POR_WHATSAPP)),
    );

    await expect(
      new ConexionDeBaileys(almacen, cargar).enviarTexto('51987654321', 'Hola'),
    ).rejects.toThrow(
      'WhatsApp cerró la sesión del número: vuelve a vincularlo.',
    );
    expect(almacen.valores.size).toBe(0);
  });

  it('una conexión que se cae se vuelve a abrir en el siguiente envío', async () => {
    const { cargar, sockets } = baileysFalso();
    const conexion = new ConexionDeBaileys(vinculada(), cargar);
    await conexion.enviarTexto('51987654321', 'Hola');

    sockets[0].cerrar(428);
    await conexion.enviarTexto('51987654321', 'Otra vez');

    expect(sockets).toHaveLength(2);
  });

  it('para vincular, pide el código cuando WhatsApp está listo y termina con la sesión guardada', async () => {
    const almacen = new AlmacenEnMemoria();
    const codigos: string[] = [];
    let creados = 0;
    const { cargar, sockets } = baileysFalso((s) =>
      setImmediate(() => {
        creados += 1;
        if (creados > 1) return s.cambiar({ connection: 'open' });
        s.cambiar({ qr: 'codigo-qr' });
        setImmediate(() => {
          (s.ev as unknown as import('node:events').EventEmitter).emit(
            'creds.update',
          );
          s.cerrar(REINICIO_PEDIDO);
        });
      }),
    );

    await new ConexionDeBaileys(almacen, cargar).vincular(
      '51900000000',
      (codigo) => codigos.push(codigo),
    );

    expect(codigos).toEqual(['ABCD1234']);
    expect(sockets[0].codigosPedidos).toEqual(['51900000000']);
    expect(almacen.valores.has('creds')).toBe(true);
    expect(sockets.at(-1)?.terminado).toBe(true);
  });
});
