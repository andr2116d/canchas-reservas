import {
  type Entorno,
  exigir,
} from '../../../../compartido/infraestructura/configuracion/configuracion';

/**
 * La pasarela con que se cobra. En producción se indica siempre, para que una web real nunca
 * quede en demostración sin saberlo; fuera de producción se usa la demostración.
 */
export function leerModoDeLaPasarela(entorno: Entorno): 'DEMOSTRACION' {
  const valor =
    entorno.NODE_ENV === 'production'
      ? exigir(entorno, 'PASARELA_DE_PAGOS')
      : (entorno.PASARELA_DE_PAGOS ?? 'demostracion');
  if (valor.trim() !== 'demostracion')
    throw new Error('PASARELA_DE_PAGOS solo admite «demostracion» por ahora.');
  return 'DEMOSTRACION';
}
