import type { LineaDeDetalle } from './linea-de-detalle';

const NOMBRE_DEL_CAMPO: Record<string, string> = {
  razonSocial: 'Razón social',
  ruc: 'RUC',
  direccion: 'Dirección',
  distrito: 'Distrito',
  celular: 'Celular',
  fijo: 'Teléfono fijo',
  correo: 'Correo',
  horarioDeOficina: 'Horario de oficina',
};

/**
 * Qué datos del local cambiaron, sin sus valores: un RUC de persona natural contiene su DNI.
 * Lo que no sea un campo conocido se ignora.
 */
export function detalleDeDatosDelLocal(
  accion: string,
  detalle: Record<string, unknown>,
): LineaDeDetalle[] {
  const campos = Array.isArray(detalle.campos) ? detalle.campos : [];
  const despues = accion === 'ALTA' ? 'Registrado' : 'Actualizado';
  return campos
    .filter(
      (campo): campo is string =>
        typeof campo === 'string' && campo in NOMBRE_DEL_CAMPO,
    )
    .map((campo) => ({ campo: NOMBRE_DEL_CAMPO[campo], antes: null, despues }));
}
