import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { ConflictoError } from '../../../../compartido/dominio/dominio.error';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import {
  resumirCaja,
  type MovimientoDeCaja,
} from '../../dominio/resumen-de-caja';

type MovimientoGuardado = Omit<MovimientoDeCaja, 'centimos'> & {
  id: number;
  origen:
    | 'PAGO'
    | 'DEVOLUCION'
    | 'DEVOLUCION_DE_RECORTE'
    | 'DEVOLUCION_DE_AUSENCIA';
  monto: Prisma.Decimal;
};

@Injectable()
export class PrismaCajaRepository {
  constructor(readonly prisma: PrismaService) {}

  // Serializa operaciones de caja de la misma persona sin detener el registro de cobros.
  async bloquear(tx: Prisma.TransactionClient, titularId: number) {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(24, ${titularId}::int)`;
  }

  async movimientos(
    tx: Prisma.TransactionClient,
    titularId: number,
    cierreId: number | null,
  ) {
    // Una sentencia da a ambas fuentes el mismo corte de movimientos confirmados. Cuenta el
    // dinero que pasó por la caja: el redondeo en efectivo baja un cobro y sube una devolución.
    const movimientos = await tx.$queryRaw<MovimientoGuardado[]>`
      SELECT id, 'PAGO' AS origen, upper(concepto::text) AS concepto, upper(metodo::text) AS metodo,
        monto - redondeo AS monto, numero_operacion AS "numeroOperacion", registrado_en AS hora
      FROM pago p LEFT JOIN pago_en_cierre_de_caja a ON a.pago_id = p.id
      WHERE registrado_por_id = ${titularId} AND a.cierre_id IS NOT DISTINCT FROM ${cierreId}::int
      UNION ALL
      SELECT id, 'DEVOLUCION' AS origen, 'DEVOLUCION', upper(metodo::text), monto + redondeo, numero_operacion, entregada_en
      FROM devolucion_entregada d LEFT JOIN devolucion_en_cierre_de_caja a ON a.devolucion_id = d.id
      WHERE entregada_por_id = ${titularId} AND a.cierre_id IS NOT DISTINCT FROM ${cierreId}::int
      UNION ALL
      SELECT id, 'DEVOLUCION_DE_RECORTE' AS origen, 'DEVOLUCION', upper(metodo::text), monto + redondeo, numero_operacion, entregada_en
      FROM devolucion_de_recorte d LEFT JOIN devolucion_de_recorte_en_cierre_de_caja a ON a.devolucion_id = d.id
      WHERE entregada_por_id = ${titularId} AND a.cierre_id IS NOT DISTINCT FROM ${cierreId}::int
      UNION ALL
      SELECT id, 'DEVOLUCION_DE_AUSENCIA' AS origen, 'DEVOLUCION', upper(metodo::text), monto + redondeo, numero_operacion, entregada_en
      FROM devolucion_de_ausencia d LEFT JOIN devolucion_de_ausencia_en_cierre_de_caja a ON a.devolucion_id = d.id
      WHERE entregada_por_id = ${titularId} AND a.cierre_id IS NOT DISTINCT FROM ${cierreId}::int
      ORDER BY hora, concepto, id`;
    return movimientos.map(({ monto, ...movimiento }) => ({
      ...movimiento,
      centimos: monto.times(100).toNumber(),
    }));
  }

  async cajaActual(tx: Prisma.TransactionClient, titularId: number) {
    const anterior = await tx.cierreDeCaja.findFirst({
      where: { titularId },
      orderBy: { id: 'desc' },
      select: { id: true },
    });
    const movimientos = await this.movimientos(tx, titularId, null);
    // El cierre anterior cambia la versión incluso si se cierra una caja vacía.
    const version = createHash('sha256')
      .update(
        JSON.stringify([
          anterior?.id,
          movimientos.map(({ origen, id }) => [origen, id]),
        ]),
      )
      .digest('hex');
    return { movimientos, version, ...resumirCaja(movimientos) };
  }

  async asignar(
    tx: Prisma.TransactionClient,
    cierreId: number,
    movimientos: Awaited<ReturnType<PrismaCajaRepository['movimientos']>>,
  ) {
    const pagos = movimientos
      .filter(({ origen }) => origen === 'PAGO')
      .map(({ id }) => id);
    const devoluciones = movimientos
      .filter(({ origen }) => origen === 'DEVOLUCION')
      .map(({ id }) => id);
    const devolucionesDeRecorte = movimientos
      .filter(({ origen }) => origen === 'DEVOLUCION_DE_RECORTE')
      .map(({ id }) => id);
    const devolucionesDeAusencia = movimientos
      .filter(({ origen }) => origen === 'DEVOLUCION_DE_AUSENCIA')
      .map(({ id }) => id);
    if (pagos.length)
      await tx.pagoEnCierreDeCaja.createMany({
        data: pagos.map((pagoId) => ({ pagoId, cierreId })),
      });
    if (devoluciones.length)
      await tx.devolucionEnCierreDeCaja.createMany({
        data: devoluciones.map((devolucionId) => ({ devolucionId, cierreId })),
      });
    if (devolucionesDeRecorte.length)
      await tx.devolucionDeRecorteEnCierreDeCaja.createMany({
        data: devolucionesDeRecorte.map((devolucionId) => ({
          devolucionId,
          cierreId,
        })),
      });
    if (devolucionesDeAusencia.length)
      await tx.devolucionDeAusenciaEnCierreDeCaja.createMany({
        data: devolucionesDeAusencia.map((devolucionId) => ({
          devolucionId,
          cierreId,
        })),
      });
  }
}

export function cajaCambio() {
  return new ConflictoError('La caja cambió. Vuelve a revisar el resumen.', {});
}
