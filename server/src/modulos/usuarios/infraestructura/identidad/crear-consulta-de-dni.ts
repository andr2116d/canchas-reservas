import {
  type Entorno,
  esEntornoLocal,
  exigir,
} from '../../../../compartido/infraestructura/configuracion/configuracion';
import type { ConsultaDeDni } from '../../aplicacion/consulta-de-dni.port';
import { ApisPeruConsultaDeDniAdapter } from './apisperu-consulta-de-dni.adapter';
import { SinConsultaDeDniAdapter } from './sin-consulta-de-dni.adapter';

const URL_DE_APISPERU = 'https://dniruc.apisperu.com/api/v1';

/**
 * El registro de identidad que indica `CONSULTA_DE_DNI`: «apisperu» o «ninguna» (por
 * defecto). Pasar a RENIEC es sumar aquí su adaptador.
 */
export function crearConsultaDeDni(entorno: Entorno): ConsultaDeDni {
  const proveedor = entorno.CONSULTA_DE_DNI?.trim() || 'ninguna';
  if (proveedor === 'ninguna') return new SinConsultaDeDniAdapter();
  if (proveedor !== 'apisperu')
    throw new Error('CONSULTA_DE_DNI admite «ninguna» o «apisperu».');
  return new ApisPeruConsultaDeDniAdapter({
    url: leerUrl(entorno),
    token: exigir(entorno, 'APISPERU_TOKEN'),
  });
}

/** Fuera del entorno local va siempre por HTTPS: el token viaja en la dirección. */
function leerUrl(entorno: Entorno): string {
  const url = (entorno.APISPERU_URL?.trim() || URL_DE_APISPERU).replace(
    /\/+$/,
    '',
  );
  if (!esEntornoLocal(entorno) && !url.startsWith('https://'))
    throw new Error('APISPERU_URL debe usar HTTPS.');
  return url;
}
