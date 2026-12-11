import { Logger } from '@nestjs/common';
import type { OrigenDeDevolucionPresencial } from './aplicacion/comprobantes.port';
import { EmitirComprobantesUseCase } from './aplicacion/emitir-comprobantes.use-case';

export { EmitirComprobantesUseCase } from './aplicacion/emitir-comprobantes.use-case';
export { ReintentarComprobanteUseCase } from './aplicacion/reintentar-comprobante.use-case';
export { ComprobantesModule } from './comprobantes.module';

const registro = new Logger('ComprobantesInmediatos');

/** Firma el comprobante de un pago presencial sin impedir que el cobro ya guardado responda bien. */
export async function intentarEmitirDePago(
  emisor: EmitirComprobantesUseCase | undefined,
  pagoId: number | null | undefined,
): Promise<void> {
  if (!emisor || !pagoId) return;
  try {
    await emisor.emitirDePago(pagoId);
  } catch (error) {
    registro.warn(
      `No se pudo firmar al instante el comprobante del pago ${pagoId}: ${String(error)}`,
    );
  }
}

/** Firma la nota de crédito de una devolución presencial sin afectar el registro ya guardado. */
export async function intentarEmitirDeDevolucion(
  emisor: EmitirComprobantesUseCase | undefined,
  origen: OrigenDeDevolucionPresencial,
): Promise<void> {
  if (!emisor || (!origen.entregadaId && !origen.recorteId)) return;
  try {
    await emisor.emitirDeDevolucion(origen);
  } catch (error) {
    registro.warn(
      `No se pudo firmar al instante la nota de crédito: ${String(error)}`,
    );
  }
}
