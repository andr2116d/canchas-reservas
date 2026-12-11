import { Prisma } from '../../../../generated/prisma/client';
import type { ComprobanteNuevo } from '../../aplicacion/comprobantes.port';

type Transaccion = Pick<Prisma.TransactionClient, '$queryRaw'>;

function saldoDeLaEntrega(nota: ComprobanteNuevo) {
  if (nota.devolucionEntregadaId) {
    return Prisma.sql`SELECT d.monto - COALESCE(SUM(n.total), 0) AS saldo
      FROM devolucion_entregada d LEFT JOIN comprobante n ON n.devolucion_entregada_id = d.id
      WHERE d.id = ${nota.devolucionEntregadaId} GROUP BY d.id`;
  }
  if (nota.devolucionDeRecorteId) {
    return Prisma.sql`SELECT d.monto - COALESCE(SUM(n.total), 0) AS saldo
      FROM devolucion_de_recorte d LEFT JOIN comprobante n ON n.devolucion_de_recorte_id = d.id
      WHERE d.id = ${nota.devolucionDeRecorteId} GROUP BY d.id`;
  }
  return Prisma.sql`SELECT d.monto - COALESCE(SUM(n.total), 0) AS saldo
    FROM devolucion_de_ausencia d LEFT JOIN comprobante n ON n.devolucion_de_ausencia_id = d.id
    WHERE d.id = ${nota.devolucionDeAusenciaId} GROUP BY d.id`;
}

/** Revalida los saldos bajo el candado de la reserva antes de firmar y asignar un número. */
export async function sePuedeGuardarNota(
  tx: Transaccion,
  nota: ComprobanteNuevo,
) {
  const monto = nota.desglose.total.enSoles();
  await tx.$queryRaw`SELECT id FROM reserva WHERE id = ${nota.reservaId} FOR UPDATE`;

  const [original] = await tx.$queryRaw<{ alcanza: boolean }[]>`
    SELECT c.total
       - COALESCE((SELECT SUM(n.total) FROM comprobante n WHERE n.referencia_id = c.id), 0)
       - CASE WHEN ${nota.devolucionEnLineaId}::integer IS NOT NULL THEN 0 ELSE COALESCE((
          SELECT SUM(d.monto) FROM devolucion_en_linea d
          WHERE d.intento_de_pago_id = c.intento_de_pago_id
            AND NOT EXISTS (SELECT 1 FROM comprobante n WHERE n.devolucion_en_linea_id = d.id)
        ), 0) END >= ${monto}::numeric AS alcanza
    FROM comprobante c WHERE c.id = ${nota.referenciaId} AND c.reserva_id = ${nota.reservaId}`;
  if (!original?.alcanza) return false;
  if (nota.devolucionEnLineaId) return true;

  const [entrega] = await tx.$queryRaw<{ alcanza: boolean }[]>`
    SELECT saldo >= ${monto}::numeric AS alcanza FROM (${saldoDeLaEntrega(nota)}) AS entrega`;
  return entrega?.alcanza ?? false;
}
