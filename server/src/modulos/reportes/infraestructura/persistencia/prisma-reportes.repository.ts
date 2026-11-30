import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import {
  PAGOS_DEL_TURNO,
  pagadoDeLasFilas,
} from '../../../reservas/infraestructura/persistencia/pagos-del-turno';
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

@Injectable()
export class PrismaReportesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async consultar(inicio: Date, antesDe: Date): Promise<FuentesDelDashboard> {
    const rango = { gte: inicio, lt: antesDe };
    const [turnos, pagos, devoluciones] = await this.prisma.$transaction(
      [
        this.prisma.reserva.findMany({
          where: { inicio: rango },
          select: {
            ...RESERVA,
            precio: true,
            pagos: PAGOS_DEL_TURNO,
            cancelacion: { select: { motivo: true } },
          },
        }),
        this.prisma.pago.findMany({
          where: { registradoEn: rango },
          select: { concepto: true, monto: true, reserva: { select: RESERVA } },
        }),
        this.prisma.devolucionEntregada.findMany({
          where: { entregadaEn: rango },
          select: {
            monto: true,
            cancelacion: { select: { reserva: { select: RESERVA } } },
          },
        }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );

    return {
      turnos: turnos.map(({ precio, pagos, cancelacion, ...turno }) => ({
        ...datosDelTurno(turno),
        precio: centimos(precio),
        pagado: pagadoDeLasFilas(pagos).centimos,
        motivo: cancelacion?.motivo,
      })),
      pagos: pagos.map(({ concepto, monto, reserva }) => ({
        reserva: datosDelTurno(reserva),
        concepto,
        centimos: centimos(monto),
      })),
      devoluciones: devoluciones.map(({ monto, cancelacion }) => ({
        reserva: datosDelTurno(cancelacion.reserva),
        centimos: centimos(monto),
      })),
    };
  }
}
