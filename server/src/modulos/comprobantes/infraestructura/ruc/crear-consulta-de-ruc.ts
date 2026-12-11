import type { Entorno } from '../../../../compartido/infraestructura/configuracion/configuracion';
import { leerConfiguracionDeApisPeru } from '../../../../compartido/infraestructura/apisperu/configuracion-de-apisperu';
import type { ConsultaDeRuc } from '../../aplicacion/consulta-de-ruc.port';
import { ApisPeruConsultaDeRucAdapter } from './apisperu-consulta-de-ruc.adapter';
import { SinConsultaDeRucAdapter } from './sin-consulta-de-ruc.adapter';

/**
 * El proveedor que indica `CONSULTA_DE_RUC` (o `CONSULTA_DE_DNI` si no se define):
 * «apisperu» o «ninguna».
 */
export function crearConsultaDeRuc(entorno: Entorno): ConsultaDeRuc {
  const proveedor =
    entorno.CONSULTA_DE_RUC?.trim() ||
    entorno.CONSULTA_DE_DNI?.trim() ||
    'ninguna';
  if (proveedor === 'ninguna') return new SinConsultaDeRucAdapter();
  if (proveedor !== 'apisperu') {
    throw new Error('CONSULTA_DE_RUC admite «ninguna» o «apisperu».');
  }
  return new ApisPeruConsultaDeRucAdapter(leerConfiguracionDeApisPeru(entorno));
}
