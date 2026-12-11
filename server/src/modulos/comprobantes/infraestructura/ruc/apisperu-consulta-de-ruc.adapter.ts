import { Logger } from '@nestjs/common';
import {
  type ConfiguracionDeApisPeru,
  leerJsonDeApisPeru,
} from '../../../../compartido/infraestructura/apisperu/configuracion-de-apisperu';
import type {
  ConsultaDeRuc,
  RucConsultado,
} from '../../aplicacion/consulta-de-ruc.port';

// Lo que se espera a APIs Perú mientras el cliente o recepción llena la factura.
const ESPERA = 5_000;
// Un RUC puede traer actividades económicas y padrones; más de 16 KB es anómalo.
const LARGO_MAXIMO = 16_384;
const NO_DISPONIBLE = { tipo: 'no-disponible' } as const;

/**
 * Consulta un RUC en APIs Perú (`GET /ruc/{numero}?token=`). Toma solo razón social,
 * dirección, estado y condición; nunca registra el RUC ni el token.
 */
export class ApisPeruConsultaDeRucAdapter implements ConsultaDeRuc {
  private readonly registro = new Logger('ConsultaDeRuc');

  constructor(
    private readonly configuracion: ConfiguracionDeApisPeru,
    private readonly pedirHttp: typeof fetch = fetch,
  ) {}

  async consultar(ruc: string): Promise<RucConsultado> {
    const direccion = new URL(`${this.configuracion.url}/ruc/${ruc}`);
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
      return leerRespuesta(ruc, await respuesta.text());
    } catch {
      this.registro.warn('APIs Perú no respondió a tiempo.');
      return NO_DISPONIBLE;
    }
  }
}

function leerRespuesta(ruc: string, texto: string): RucConsultado {
  if (texto.length > LARGO_MAXIMO) return NO_DISPONIBLE;
  const cuerpo = leerJsonDeApisPeru(texto);
  if (cuerpo?.success === false) return { tipo: 'no-encontrado' };
  const { razonSocial, estado, direccion, condicion } = cuerpo ?? {};
  if (
    cuerpo?.ruc !== ruc ||
    typeof razonSocial !== 'string' ||
    typeof estado !== 'string'
  ) {
    return NO_DISPONIBLE;
  }
  return {
    tipo: 'encontrado',
    razonSocial,
    estado,
    direccion: typeof direccion === 'string' ? direccion : null,
    condicion: typeof condicion === 'string' ? condicion : null,
  };
}
