import type { Accion } from './categorias-del-historial';
import { enSoles, type LineaDeDetalle } from './linea-de-detalle';

const CAMPOS_DE_CIERRE = {
  efectivoEsperado: 'Efectivo esperado',
  efectivoContado: 'Efectivo contado',
  observacion: 'Observación',
  motivo: 'Motivo de reapertura',
} as const;

const MOTIVOS_DE_DEVOLUCION: Record<string, string> = {
  VENCIMIENTO: 'Vencimiento del plazo',
  CANCELACION: 'Cancelación',
  RECORTE: 'Recorte de turnos',
  AUSENCIA: 'Ausencia',
};

const ESTADOS_DE_DEVOLUCION: Record<string, string> = {
  DEVUELTA: 'Devuelta',
  FALLIDA: 'Fallida',
};

const TIPOS_DE_COMPROBANTE: Record<string, string> = {
  BOLETA: 'Boleta',
  FACTURA: 'Factura',
  NOTA_DE_CREDITO: 'Nota de crédito',
};

const texto = (valor: unknown) =>
  typeof valor === 'string' && valor.length > 0 ? valor : null;

const linea = (campo: string, despues: string | null): LineaDeDetalle[] =>
  despues ? [{ campo, antes: null, despues }] : [];

/** Detalle legible de cierres, reaperturas, devoluciones en línea y reintentos manuales. */
export function detalleDeCaja(
  accion: Accion,
  detalle: Record<string, unknown>,
): LineaDeDetalle[] {
  if (accion === 'DEVOLUCION_EN_LINEA' || accion === 'REINTENTO_DE_DEVOLUCION') {
    const monto = texto(detalle.monto);
    const motivo = texto(detalle.motivo);
    const estado = texto(detalle.estado);
    return [
      ...linea('Monto', monto ? enSoles(monto) : null),
      ...linea('Motivo', motivo ? (MOTIVOS_DE_DEVOLUCION[motivo] ?? motivo) : null),
      ...linea('Estado', estado ? (ESTADOS_DE_DEVOLUCION[estado] ?? estado) : null),
      ...linea('Detalle', texto(detalle.mensaje)),
    ];
  }
  if (accion === 'REINTENTO_DE_COMPROBANTE') {
    const tipo = texto(detalle.tipo);
    const total = texto(detalle.total);
    return [
      ...linea('Comprobante', tipo ? (TIPOS_DE_COMPROBANTE[tipo] ?? tipo) : null),
      ...linea('Reserva', texto(detalle.reserva)),
      ...linea('Total', total ? enSoles(total) : null),
    ];
  }
  return Object.entries(CAMPOS_DE_CIERRE).flatMap(([clave, campo]) => {
    const valor = texto(detalle[clave]);
    return linea(
      campo,
      valor && clave.startsWith('efectivo') ? enSoles(valor) : valor,
    );
  });
}
