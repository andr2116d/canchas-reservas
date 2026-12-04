import { cifrarParaCulqi } from './cifrado-de-culqi';
import type { ConfiguracionDeCulqi } from './configuracion-de-culqi';

const API_DE_CULQI = 'https://api.culqi.com/v2';
// Lo que se espera a Culqi antes de dar el pedido por perdido y consultarlo después.
const ESPERA_POR_DEFECTO = 20_000;
const RUTA_VALIDA = /^\/[A-Za-z0-9_/-]+(\?[A-Za-z0-9_=&%.-]*)?$/;

export interface RespuestaDeCulqi {
  estado: number;
  cuerpo: Record<string, unknown>;
}

/** No se sabe si Culqi recibió el pedido: lo que pasó se consulta después. */
export class SinRespuestaDeCulqiError extends Error {
  constructor() {
    super('Culqi no respondió.');
  }
}

/**
 * Habla con la API de Culqi con la llave privada. Si hay llave RSA de backend, cifra cada cuerpo.
 * Devuelve el estado y el JSON tal cual; sin respuesta clara lanza `SinRespuestaDeCulqiError`.
 */
export class ClienteDeCulqi {
  constructor(
    private readonly configuracion: ConfiguracionDeCulqi,
    private readonly pedirHttp: typeof fetch = fetch,
    private readonly espera = ESPERA_POR_DEFECTO,
  ) {}

  enviar(ruta: string, cuerpo: object): Promise<RespuestaDeCulqi> {
    const rsa = this.configuracion.rsaBackend;
    const cabeceras: Record<string, string> = rsa
      ? { 'x-culqi-rsa-id': rsa.id }
      : {};
    const contenido = rsa ? cifrarParaCulqi(cuerpo, rsa.llavePublica) : cuerpo;
    return this.pedir(ruta, {
      method: 'POST',
      body: JSON.stringify(contenido),
      cabeceras,
    });
  }

  leer(ruta: string): Promise<RespuestaDeCulqi> {
    return this.pedir(ruta, { method: 'GET', cabeceras: {} });
  }

  private async pedir(
    ruta: string,
    {
      method,
      body,
      cabeceras,
    }: { method: string; body?: string; cabeceras: Record<string, string> },
  ): Promise<RespuestaDeCulqi> {
    if (!RUTA_VALIDA.test(ruta)) throw new Error('Ruta de Culqi no válida.');
    const respuesta = await this.pedirHttp(`${API_DE_CULQI}${ruta}`, {
      method,
      body,
      headers: {
        Authorization: `Bearer ${this.configuracion.llavePrivada}`,
        'Content-Type': 'application/json',
        ...cabeceras,
      },
      signal: AbortSignal.timeout(this.espera),
    }).catch(() => {
      throw new SinRespuestaDeCulqiError();
    });
    const cuerpo = await leerJson(respuesta);
    return { estado: respuesta.status, cuerpo };
  }
}

async function leerJson(respuesta: Response): Promise<Record<string, unknown>> {
  try {
    const cuerpo: unknown = await respuesta.json();
    if (cuerpo && typeof cuerpo === 'object')
      return cuerpo as Record<string, unknown>;
  } catch {
    // Cae al error de abajo: sin JSON no se sabe qué pasó.
  }
  throw new SinRespuestaDeCulqiError();
}
