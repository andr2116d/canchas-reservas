import { type Entorno } from '../../../../compartido/infraestructura/configuracion/configuracion';
import { leerConfiguracionDeApisPeru } from '../../../../compartido/infraestructura/apisperu/configuracion-de-apisperu';
import type { ConsultaDeDni } from '../../aplicacion/consulta-de-dni.port';
import { ApisPeruConsultaDeDniAdapter } from './apisperu-consulta-de-dni.adapter';
import { SinConsultaDeDniAdapter } from './sin-consulta-de-dni.adapter';

/**
 * El registro de identidad que indica `CONSULTA_DE_DNI`: «apisperu» o «ninguna» (por
 * defecto). Pasar a RENIEC es sumar aquí su adaptador.
 */
export function crearConsultaDeDni(entorno: Entorno): ConsultaDeDni {
  const proveedor = entorno.CONSULTA_DE_DNI?.trim() || 'ninguna';
  if (proveedor === 'ninguna') return new SinConsultaDeDniAdapter();
  if (proveedor !== 'apisperu')
    throw new Error('CONSULTA_DE_DNI admite «ninguna» o «apisperu».');
  return new ApisPeruConsultaDeDniAdapter(leerConfiguracionDeApisPeru(entorno));
}
