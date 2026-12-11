import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import {
  descuentoDeRecortes,
  PAGOS_DEL_TURNO,
  pagadoDeLasFilas,
  RECORTES_DE_LA_RESERVA,
} from '../../../reservas/api-reservas';
import type { FuentesDelDashboard } from '../../dominio/indicadores-del-dashboard';

const RESERVA = {
  codigo: true,
  inicio: true,
  fin: true,
  estado: true,
  cancha: { select: { nombre: true } },
} satisfies Prisma.ReservaSelect;

type ReservaGuardada = Prisma.ReservaGetPayload<{ select: typeof RESERVA }>;

function datosDelTurno({ cancha, ...reserva }: ReservaGuardada) {
  return { ...reserva, cancha: cancha.nombre };
}

function centimos(monto: Prisma.Decimal) {
  return monto.times(100).toNumber();
}

/** Lo que cuenta un pago o una devolución y el redondeo en efectivo que no pasó por la caja. */
const MOVIMIENTO = { monto: true, redondeo: true } as const;

function delMovimiento(fila: {
  monto: Prisma.Decimal;
  redondeo: Prisma.Decimal;
}) {
  return { centimos: centimos(fila.monto), redondeo: centimos(fila.redondeo) };
}

@Injectable()
export class PrismaReportesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async consultar(inicio: Date, antesDe: Date): Promise<FuentesDelDashboard> {
    const rango = { gte: inicio, lt: antesDe };
    const [
      turnos,
      pagos,
      devoluciones,
      devolucionesDeRecorte,
      devolucionesDeAusencia,
    ] = await this.leerFuentes(rango);
    return {
      turnos: turnos.map(({ precio, pagos, recortes, cancelacion, ...turno }) => {
        const { retenido, devuelto } = descuentoDeRecortes(recortes);
        return {
          ...datosDelTurno(turno),
          precio: centimos(precio) + retenido,
          pagado: Math.max(pagadoDeLasFilas(pagos).centimos - devuelto, 0),
          motivo: cancelacion?.motivo,
        };
      }),
      pagos: pagos.map(({ concepto, reserva, ...fila }) => ({
        reserva: datosDelTurno(reserva),
        concepto,
        ...delMovimiento(fila),
      })),
      devoluciones: [
        ...devoluciones.map(({ cancelacion, ...fila }) => ({
          reserva: datosDelTurno(cancelacion.reserva),
          ...delMovimiento(fila),
        })),
        ...devolucionesDeRecorte.map(({ recorte, ...fila }) => ({
          reserva: datosDelTurno(recorte.reserva),
          ...delMovimiento(fila),
        })),
        ...devolucionesDeAusencia.map(({ ausencia, ...fila }) => ({
          reserva: datosDelTurno(ausencia.reserva),
          ...delMovimiento(fila),
        })),
      ],
    };
  }

  private leerFuentes(rango: { gte: Date; lt: Date }) {
    return this.prisma.$transaction(
      [
        this.prisma.reserva.findMany({
          where: { inicio: rango },
          select: {
            ...RESERVA,
            precio: true,
            pagos: PAGOS_DEL_TURNO,
            recortes: RECORTES_DE_LA_RESERVA,
            cancelacion: { select: { motivo: true } },
          },
        }),
        this.prisma.pago.findMany({
          where: { registradoEn: rango },
          select: {
            concepto: true,
            ...MOVIMIENTO,
            reserva: { select: RESERVA },
          },
        }),
        this.prisma.devolucionEntregada.findMany({
          where: { entregadaEn: rango },
          select: {
            ...MOVIMIENTO,
            cancelacion: { select: { reserva: { select: RESERVA } } },
          },
        }),
        this.prisma.devolucionDeRecorte.findMany({
          where: { entregadaEn: rango },
          select: {
            ...MOVIMIENTO,
            recorte: { select: { reserva: { select: RESERVA } } },
          },
        }),
        this.prisma.devolucionDeAusencia.findMany({
          where: { entregadaEn: rango },
          select: {
            ...MOVIMIENTO,
            ausencia: { select: { reserva: { select: RESERVA } } },
          },
        }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
  }
}
