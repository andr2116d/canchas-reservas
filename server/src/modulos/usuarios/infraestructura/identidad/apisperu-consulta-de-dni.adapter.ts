import { Logger } from '@nestjs/common';
import type {
  ConsultaDeDni,
  DniConsultado,
} from '../../aplicacion/consulta-de-dni.port';

// Lo que se espera a APIs Perú: quien se registra está esperando sus nombres.
const ESPERA = 5_000;
// Una respuesta de un DNI ocupa unos cientos de caracteres; más es una respuesta extraña.
const LARGO_MAXIMO = 4_096;
const NO_DISPONIBLE = { tipo: 'no-disponible' } as const;

export interface ConfiguracionDeApisPeru {
  url: string;
  token: string;
}

/**
 * Consulta un DNI en APIs Perú (`GET /dni/{numero}?token=`). Solo toma los nombres y
 * apellidos; ante cualquier falla responde `no-disponible` y nunca registra el DNI ni el token.
 */
export class ApisPeruConsultaDeDniAdapter implements ConsultaDeDni {
  private readonly registro = new Logger('ConsultaDeDni');

  constructor(
    private readonly configuracion: ConfiguracionDeApisPeru,
    private readonly pedirHttp: typeof fetch = fetch,
  ) {}

  async consultar(dni: string): Promise<DniConsultado> {
    const direccion = new URL(`${this.configuracion.url}/dni/${dni}`);
    direccion.searchParams.set('token', this.configuracion.token);
    try {
      const respuesta = await this.pedirHttp(direccion, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(ESPERA),
      });
      if (respuesta.status !== 200) {
        this.registro.warn(`APIs Perú respondió ${respuesta.status}.`);
        return NO_DISPONIBLE;
      }
      return leerRespuesta(dni, await respuesta.text());
    } catch {
      this.registro.warn('APIs Perú no respondió a tiempo.');
      return NO_DISPONIBLE;
    }
  }
}

function leerRespuesta(dni: string, texto: string): DniConsultado {
  if (texto.length > LARGO_MAXIMO) return NO_DISPONIBLE;
  const cuerpo = leerJson(texto);
  if (cuerpo?.success === false) return { tipo: 'no-encontrado' };
  const { nombres, apellidoPaterno, apellidoMaterno } = cuerpo ?? {};
  const sonTexto = [nombres, apellidoPaterno, apellidoMaterno].every(
    (valor) => typeof valor === 'string',
  );
  if (cuerpo?.dni !== dni || !sonTexto) return NO_DISPONIBLE;
  return {
    tipo: 'encontrado',
    nombres: nombres as string,
    apellidoPaterno: apellidoPaterno as string,
    apellidoMaterno: apellidoMaterno as string,
  };
}

function leerJson(texto: string): Record<string, unknown> | null {
  try {
    const valor: unknown = JSON.parse(texto);
    return valor && typeof valor === 'object' && !Array.isArray(valor)
      ? (valor as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
