/**
 * Lo que La Previa usa de Baileys, con sus tipos mínimos. Baileys es un módulo ESM: se carga con
 * `import()` solo cuando WhatsApp va por Baileys, y las pruebas le pasan uno falso.
 */
export interface EventosDelSocket {
  on(evento: 'creds.update', alCambiar: () => void): void;
  on(
    evento: 'connection.update',
    alCambiar: (cambio: CambioDeConexion) => void,
  ): void;
}

export interface CambioDeConexion {
  connection?: 'open' | 'connecting' | 'close';
  qr?: string;
  lastDisconnect?: { error?: { output?: { statusCode?: number } } };
}

export interface SocketDeWhatsapp {
  ev: EventosDelSocket;
  sendMessage(
    jid: string,
    contenido: { text: string },
  ): Promise<{ key: { id?: string | null } } | undefined>;
  requestPairingCode(numero: string): Promise<string>;
  end(error?: Error): void;
}

export interface CredencialesDeWhatsapp {
  registered?: boolean;
  [dato: string]: unknown;
}

export interface ClavesDeSignal {
  get(tipo: string, ids: string[]): Promise<Record<string, unknown>>;
  set(datos: Record<string, Record<string, unknown>>): Promise<void>;
}

export interface ModuloDeBaileys {
  default: (opciones: Record<string, unknown>) => SocketDeWhatsapp;
  BufferJSON: {
    replacer: (clave: string, valor: unknown) => unknown;
    reviver: (clave: string, valor: unknown) => unknown;
  };
  initAuthCreds: () => CredencialesDeWhatsapp;
  makeCacheableSignalKeyStore: (
    claves: ClavesDeSignal,
    registro: unknown,
  ) => ClavesDeSignal;
  proto: {
    Message: {
      AppStateSyncKeyData: { fromObject: (valor: unknown) => unknown };
    };
  };
  Browsers: { macOS: (navegador: string) => [string, string, string] };
  fetchLatestBaileysVersion: () => Promise<{ version: number[] }>;
  DisconnectReason: { loggedOut: number; restartRequired: number };
}

/** Carga Baileys de verdad; `import()` porque es ESM y el server compila a CommonJS. */
export const cargarBaileys = (): Promise<ModuloDeBaileys> =>
  import('baileys') as unknown as Promise<ModuloDeBaileys>;
