import { Injectable } from '@nestjs/common';
import { Monto } from '../../../../compartido/dominio/monto.value-object';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type { RegistroDeCancelaciones } from '../../aplicacion/registro-de-cancelaciones.port';
import type {
  DecisionDeCancelacion,
  ReservaParaCancelar,
} from '../../dominio/cancelacion-del-jugador';
import { ReservaNoEncontradaError } from '../../dominio/reserva-no-encontrada.error';
import { aMonto } from './monto-de-la-base';

const CAMPOS = {
  id: true,
  estado: true,
  inicio: true,
  venceEn: true,
  adelanto: true,
  reglaDeCancelacion: {
    select: {
      rangos: {
        select: { desdeHoras: true, porcentaje: true, ofreceCredito: true },
      },
    },
  },
  // Lo pagado por el turno: el material se cobra aparte y no se devuelve al cancelar.
  pagos: {
    where: { concepto: { in: ['ADELANTO', 'SALDO'] } },
    select: { monto: true },
  },
} satisfies Prisma.ReservaSelect;

type Fila = Prisma.ReservaGetPayload<{ select: typeof CAMPOS }>;

/** Cancela en una transacción, con la reserva bloqueada: dos pedidos a la vez no duplican nada. */
@Injectable()
export class PrismaRegistroDeCancelacionesAdapter implements RegistroDeCancelaciones {
  constructor(private readonly prisma: PrismaService) {}

  async delTitular(titularId: number, codigo: string) {
    const fila = await this.prisma.reserva.findFirst({
      where: { codigo, titularId },
      select: CAMPOS,
    });
    return fila ? aReserva(fila) : undefined;
  }

  cancelar(
    titularId: number,
    codigo: string,
    canceladaEn: Date,
    decidir: (reserva: ReservaParaCancelar) => DecisionDeCancelacion,
  ): Promise<DecisionDeCancelacion> {
    return this.prisma.$transaction(async (tx) => {
      // Un pago, el check-in o la otra confirmación esperan este bloqueo antes de leer.
      await tx.$queryRaw`SELECT id FROM reserva WHERE codigo = ${codigo} AND titular_id = ${titularId} FOR UPDATE`;
      const fila = await tx.reserva.findFirst({
        where: { codigo, titularId },
        select: CAMPOS,
      });
      if (!fila) throw new ReservaNoEncontradaError();
      const decision = decidir(aReserva(fila));
      await tx.reserva.update({
        where: { id: fila.id, estado: fila.estado },
        data: { estado: 'CANCELADA', venceEn: null },
      });
      await tx.cancelacionDeReserva.create({
        data: aFila(fila.id, titularId, canceladaEn, decision),
      });
      return decision;
    });
  }
}

function aReserva(fila: Fila): ReservaParaCancelar {
  const centimos = fila.pagos.reduce(
    (suma, { monto }) => suma + aMonto(monto).centimos,
    0,
  );
  return {
    estado: fila.estado,
    inicio: fila.inicio,
    venceEn: fila.venceEn,
    adelanto: aMonto(fila.adelanto),
    pagado: Monto.desdeCentimos(centimos),
    rangos: fila.reglaDeCancelacion.rangos,
  };
}

function aFila(
  reservaId: number,
  canceladaPorId: number,
  canceladaEn: Date,
  decision: DecisionDeCancelacion,
): Prisma.CancelacionDeReservaUncheckedCreateInput {
  return {
    reservaId,
    canceladaPorId,
    canceladaEn,
    minutosDeAnticipacion: decision.minutosDeAnticipacion,
    desdeHoras: decision.desdeHoras,
    porcentaje: decision.porcentaje,
    pagado: decision.pagado.enSoles(),
    devolucionEnDinero: decision.devolucionEnDinero.enSoles(),
    devolucionEnCredito: decision.devolucionEnCredito.enSoles(),
    retenido: decision.retenido.enSoles(),
  };
}
