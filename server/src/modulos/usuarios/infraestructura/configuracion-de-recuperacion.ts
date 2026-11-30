import {
  type Entorno,
  exigir,
} from '../../../compartido/infraestructura/configuracion/configuracion';

export const URL_PUBLICA = Symbol('URL_PUBLICA');

const URL_LOCAL = 'http://localhost:3000';

/**
 * Dirección pública de la web, que va en los enlaces de los correos. Fuera de producción usa la
 * web local; en producción es obligatoria, para que ningún enlace apunte a un sitio equivocado.
 */
export function leerUrlPublica(entorno: Entorno): string {
  const url =
    entorno.NODE_ENV === 'production'
      ? exigir(entorno, 'URL_PUBLICA')
      : (entorno.URL_PUBLICA ?? URL_LOCAL);
  return (url.trim() || URL_LOCAL).replace(/\/+$/, '');
}
