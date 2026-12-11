import type { RespuestaGuardada } from './comprobantes.port';
import type { RespuestaDeSunat } from './sunat.port';

/** Traduce la respuesta de SUNAT al registro que se guarda junto al comprobante. */
export function respuestaAGuardar(
  respuesta: RespuestaDeSunat,
): RespuestaGuardada {
  if (respuesta.tipo === 'EXCEPCION')
    return {
      estado: 'POR_ENVIAR',
      codigo: null,
      mensaje: respuesta.descripcion,
      cdr: null,
    };
  const observaciones =
    respuesta.tipo === 'ACEPTADO' ? respuesta.observaciones : [];
  return {
    estado: respuesta.tipo,
    codigo: respuesta.codigo,
    mensaje: [respuesta.descripcion, ...observaciones].join(' · '),
    cdr: respuesta.cdr,
  };
}
