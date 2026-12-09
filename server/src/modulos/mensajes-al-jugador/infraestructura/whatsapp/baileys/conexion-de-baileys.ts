import type { AlmacenDeLaSesion } from './almacen-de-la-sesion';
import { estadoEnLaBase } from './estado-en-la-base';
import {
  cargarBaileys,
  type ModuloDeBaileys,
  type SocketDeWhatsapp,
} from './piezas-de-baileys';

const ESPERA_DE_APERTURA = 30_000;
// Tiempo para escribir el código en el celular.
const ESPERA_DEL_VINCULO = 3 * 60_000;
// Tras vincular, WhatsApp pide reiniciar la conexión una vez.
const REINTENTOS = 2;

// Baileys registra cada paso con datos de los chats: aquí no se registra nada.
const SILENCIOSO = {
  level: 'silent',
  child: () => SILENCIOSO,
  trace: () => undefined,
  debug: () => undefined,
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
  fatal: () => undefined,
};

type Resultado = 'abierta' | 'tiempo' | number;

/** Espera a que la conexión se abra o se cierre; si se cierra, da el motivo de WhatsApp. */
function esperar(socket: SocketDeWhatsapp, espera: number): Promise<Resultado> {
  return new Promise((listo) => {
    const tiempo = setTimeout(() => listo('tiempo'), espera);
    socket.ev.on('connection.update', ({ connection, lastDisconnect }) => {
      if (connection !== 'open' && connection !== 'close') return;
      clearTimeout(tiempo);
      listo(
        connection === 'open'
          ? 'abierta'
          : (lastDisconnect?.error?.output?.statusCode ?? 0),
      );
    });
  });
}

/**
 * Una sola conexión de WhatsApp Web (Baileys) para el número vinculado, abierta al primer envío y
 * reabierta si se cae. Su sesión vive cifrada en la base: un despliegue nuevo no la pierde.
 */
export class ConexionDeBaileys {
  private abierta?: Promise<SocketDeWhatsapp>;

  constructor(
    private readonly almacen: AlmacenDeLaSesion,
    private readonly cargar: () => Promise<ModuloDeBaileys> = cargarBaileys,
  ) {}

  /** Envía un texto al número (con código de país) y devuelve el id del mensaje. */
  async enviarTexto(numero: string, texto: string): Promise<string> {
    this.abierta ??= this.conectar(REINTENTOS).catch((error: unknown) => {
      this.abierta = undefined;
      throw error;
    });
    const socket = await this.abierta;
    const enviado = await socket.sendMessage(`${numero}@s.whatsapp.net`, {
      text: texto,
    });
    return enviado?.key.id ?? `baileys-${Date.now()}`;
  }

  /**
   * Vincula un número desde cero: pide a WhatsApp un código de 8 letras, que `alRecibirCodigo`
   * muestra para escribirlo en el celular, y espera a que la sesión quede abierta y guardada.
   */
  async vincular(
    numero: string,
    alRecibirCodigo: (codigo: string) => void,
  ): Promise<void> {
    await this.almacen.borrarTodo();
    let pedido = false;
    for (let intento = 0; intento <= REINTENTOS; intento++) {
      const { socket, baileys } = await this.abrir(await this.preparar());
      socket.ev.on('connection.update', ({ qr }) => {
        if (!qr || pedido) return;
        pedido = true;
        void socket.requestPairingCode(numero).then(alRecibirCodigo);
      });
      const resultado = await esperar(socket, ESPERA_DEL_VINCULO);
      if (resultado === 'abierta') return socket.end();
      if (resultado !== baileys.DisconnectReason.restartRequired)
        throw new Error(
          `WhatsApp no terminó de vincular el número (${resultado}).`,
        );
    }
    throw new Error('WhatsApp no terminó de vincular el número.');
  }

  private async conectar(reintentos: number): Promise<SocketDeWhatsapp> {
    const preparada = await this.preparar();
    if (preparada.estado.creds.registered !== true)
      throw new Error(
        'WhatsApp no está vinculado: corre npm run whatsapp:vincular.',
      );
    const { socket, baileys } = await this.abrir(preparada);
    const resultado = await esperar(socket, ESPERA_DE_APERTURA);
    if (resultado === 'abierta') return this.vigilar(socket, baileys);
    socket.end();
    if (
      resultado === baileys.DisconnectReason.restartRequired &&
      reintentos > 0
    )
      return this.conectar(reintentos - 1);
    if (resultado === baileys.DisconnectReason.loggedOut) {
      await this.almacen.borrarTodo();
      throw new Error(
        'WhatsApp cerró la sesión del número: vuelve a vincularlo.',
      );
    }
    throw new Error(`WhatsApp no abrió la conexión (${resultado}).`);
  }

  /** Si la conexión se cae, el siguiente envío abre otra; si WhatsApp cerró la sesión, se borra. */
  private vigilar(socket: SocketDeWhatsapp, baileys: ModuloDeBaileys) {
    socket.ev.on('connection.update', ({ connection, lastDisconnect }) => {
      if (connection !== 'close') return;
      this.abierta = undefined;
      if (
        lastDisconnect?.error?.output?.statusCode ===
        baileys.DisconnectReason.loggedOut
      )
        void this.almacen.borrarTodo();
    });
    return socket;
  }

  /** Baileys y la sesión guardada, antes de abrir ninguna conexión. */
  private async preparar() {
    const baileys = await this.cargar();
    return { baileys, estado: await estadoEnLaBase(this.almacen, baileys) };
  }

  private async abrir({
    baileys,
    estado,
  }: Awaited<ReturnType<ConexionDeBaileys['preparar']>>) {
    const version = await baileys
      .fetchLatestBaileysVersion()
      .then(({ version }) => version)
      .catch(() => undefined);
    const socket = baileys.default({
      auth: {
        creds: estado.creds,
        keys: baileys.makeCacheableSignalKeyStore(estado.claves, SILENCIOSO),
      },
      logger: SILENCIOSO,
      browser: baileys.Browsers.macOS('Chrome'),
      markOnlineOnConnect: false,
      syncFullHistory: false,
      ...(version && { version }),
    });
    socket.ev.on('creds.update', () => void estado.guardarCredenciales());
    return { socket, baileys };
  }
}
