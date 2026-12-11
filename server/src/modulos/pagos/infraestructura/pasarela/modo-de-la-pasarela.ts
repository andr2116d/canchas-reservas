import {
  type Entorno,
  exigir,
} from '../../../../compartido/infraestructura/configuracion/configuracion';

/**
 * La pasarela con que se cobra. En producción se indica siempre, para que una web real nunca
 * quede en demostración sin saberlo; fuera de producción se usa la demostración.
 */
export function leerModoDeLaPasarela(
  entorno: Entorno,
): 'DEMOSTRACION' | 'CULQI' {
  const valor =
    entorno.NODE_ENV === 'production'
      ? exigir(entorno, 'PASARELA_DE_PAGOS')
      : entorno.PASARELA_DE_PAGOS || 'demostracion';
  const modo = MODOS[valor.trim()];
  if (!modo)
    throw new Error('PASARELA_DE_PAGOS admite «demostracion» o «culqi».');
  return modo;
}

const MODOS: Record<string, 'DEMOSTRACION' | 'CULQI'> = {
  demostracion: 'DEMOSTRACION',
  culqi: 'CULQI',
};

const ESTADOS_DE_QR: Record<string, boolean> = {
  activado: true,
  desactivado: false,
};

/** Si se ofrece pagar con QR en línea. Por defecto activado; se apaga con `PAGO_CON_QR=desactivado`. */
export function leerPagoConQr(entorno: Entorno): boolean {
  const valor = entorno.PAGO_CON_QR?.trim() || 'activado';
  const estado = ESTADOS_DE_QR[valor];
  if (estado === undefined)
    throw new Error('PAGO_CON_QR admite «activado» o «desactivado».');
  return estado;
}
