import { EventEmitter } from 'node:events';
import type { AlmacenDeLaSesion } from '../../../src/modulos/mensajes-al-jugador/infraestructura/whatsapp/baileys/almacen-de-la-sesion';
import type {
  CambioDeConexion,
  ModuloDeBaileys,
  SocketDeWhatsapp,
} from '../../../src/modulos/mensajes-al-jugador/infraestructura/whatsapp/baileys/piezas-de-baileys';

/** La sesión en memoria, como la guarda la base pero sin cifrar. */
export class AlmacenEnMemoria implements AlmacenDeLaSesion {
  readonly valores = new Map<string, string>();

  leer(claves: string[]) {
    return Promise.resolve(
      new Map(
        claves.flatMap((c) =>
          this.valores.has(c) ? [[c, this.valores.get(c)!] as const] : [],
        ),
      ),
    );
  }

  guardar(valores: Map<string, string | null>) {
    for (const [clave, valor] of valores)
      if (valor === null) this.valores.delete(clave);
      else this.valores.set(clave, valor);
    return Promise.resolve();
  }

  borrarTodo() {
    this.valores.clear();
    return Promise.resolve();
  }
}

/** Un socket que la prueba maneja: ella decide cuándo se abre o se cierra. */
export class SocketFalso implements SocketDeWhatsapp {
  readonly ev = new EventEmitter() as unknown as SocketDeWhatsapp['ev'] &
    EventEmitter;
  readonly enviados: { jid: string; texto: string }[] = [];
  readonly codigosPedidos: string[] = [];
  terminado = false;

  constructor(readonly opciones: Record<string, unknown>) {}

  cambiar(cambio: CambioDeConexion) {
    (this.ev as EventEmitter).emit('connection.update', cambio);
  }

  cerrar(codigo: number) {
    this.cambiar({
      connection: 'close',
      lastDisconnect: { error: { output: { statusCode: codigo } } },
    });
  }

  sendMessage(jid: string, { text }: { text: string }) {
    this.enviados.push({ jid, texto: text });
    return Promise.resolve({ key: { id: `mensaje-${this.enviados.length}` } });
  }

  requestPairingCode(numero: string) {
    this.codigosPedidos.push(numero);
    return Promise.resolve('ABCD1234');
  }

  end() {
    this.terminado = true;
  }
}

export const CERRADA_POR_WHATSAPP = 401;
export const REINICIO_PEDIDO = 515;

/** Baileys falso: cada socket nuevo queda en `sockets`; `alCrear` lo maneja al nacer. */
export function baileysFalso(
  alCrear: (socket: SocketFalso) => void = (s) =>
    setImmediate(() => s.cambiar({ connection: 'open' })),
) {
  const sockets: SocketFalso[] = [];
  const modulo: ModuloDeBaileys = {
    default: (opciones) => {
      const socket = new SocketFalso(opciones);
      sockets.push(socket);
      alCrear(socket);
      return socket;
    },
    BufferJSON: { replacer: (_c, v) => v, reviver: (_c, v) => v },
    initAuthCreds: () => ({ registered: false, clave: 'nueva' }),
    makeCacheableSignalKeyStore: (claves) => claves,
    proto: { Message: { AppStateSyncKeyData: { fromObject: (v) => v } } },
    Browsers: { macOS: (n) => ['Mac OS', n, '14'] },
    fetchLatestBaileysVersion: () => Promise.resolve({ version: [2, 3000, 1] }),
    DisconnectReason: {
      loggedOut: CERRADA_POR_WHATSAPP,
      restartRequired: REINICIO_PEDIDO,
    },
  };
  return { modulo, sockets, cargar: () => Promise.resolve(modulo) };
}
