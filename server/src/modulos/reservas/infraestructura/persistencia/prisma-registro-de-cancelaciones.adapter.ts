import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import {
  COLUMNAS_DEL_AUTOR,
  nombreDelAutor,
} from '../../../../compartido/infraestructura/cifrado/nombre-del-autor';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type {
  RegistroDeCancelaciones,
  ReservaParaElPersonal,
} from '../../aplicacion/registro-de-cancelaciones.port';
import type {
  DecisionDeCancelacion,
  ReservaParaCancelar,
} from '../../dominio/cancelacion-del-jugador';
import { ReservaNoEncontradaError } from '../../../../compartido/dominio/reserva-no-encontrada.error';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import {
  pagadoAplicableDeLasFilas,
  PAGOS_DEL_TURNO,
  devueltoAlCreditoEnRecortes,
  pagosDisponiblesParaPasarela,
  RECORTES_DE_LA_RESERVA,
} from './pagos-del-turno';

const CAMPOS = {
  id: true,
  titularId: true,
  solicitudInvitada: { select: { id: true } },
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
  // El material se cobra aparte y no se devuelve al cancelar.
  pagos: {
    ...PAGOS_DEL_TURNO,
    select: {
      ...PAGOS_DEL_TURNO.select,
      metodo: true,
      intentoDePagoId: true,
      intentoDePago: { select: { devoluciones: { select: { monto: true } } } },
    },
    orderBy: { id: 'asc' },
  },
  recortes: RECORTES_DE_LA_RESERVA,
  turnos: {
    select: { id: true, inicio: true, adelanto: true },
    orderBy: { inicio: 'asc' },
  },
} satisfies Prisma.ReservaSelect;

type Fila = Prisma.ReservaGetPayload<{ select: typeof CAMPOS }>;

/** Cancela en una transacción, con la reserva bloqueada: dos pedidos a la vez no duplican nada. */
@Injectable()
export class PrismaRegistroDeCancelacionesAdapter implements RegistroDeCancelaciones {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async delTitular(titularId: number, codigo: string) {
    const fila = await this.prisma.reserva.findFirst({
      where: { codigo, titularId },
      select: CAMPOS,
    });
    return fila ? aReserva(fila) : undefined;
  }

  async buscar(codigo: string): Promise<ReservaParaElPersonal | undefined> {
    const fila = await this.prisma.reserva.findUnique({
      where: { codigo },
      select: {
        ...CAMPOS,
        codigo: true,
        fin: true,
        cancha: { select: { nombre: true } },
        titular: { select: COLUMNAS_DEL_AUTOR },
      },
    });
    if (!fila) return undefined;
    return {
      ...aReserva(fila),
      codigo: fila.codigo,
      titularId: fila.titularId,
      cliente: nombreDelAutor(this.cifrador, fila.titular),
      cancha: fila.cancha.nombre,
      fin: fila.fin,
    };
  }

  async cancelar(
    titularId: number,
    codigo: string,
    canceladaEn: Date,
    decidir: (reserva: ReservaParaCancelar) => DecisionDeCancelacion,
  ): Promise<DecisionDeCancelacion> {
    const { decision } = await this.cancelarLa(
      { codigo, titularId },
      { canceladaPorId: titularId, canceladaEn },
      decidir,
    );
    return decision;
  }

  cancelarEnRecepcion(
    codigo: string,
    canceladaPorId: number,
    canceladaEn: Date,
    decidir: (reserva: ReservaParaCancelar) => DecisionDeCancelacion,
  ) {
    return this.cancelarLa(
      { codigo },
      { canceladaPorId, canceladaEn },
      decidir,
    );
  }

  /** La reserva que cumple `donde`, bloqueada, decidida y cancelada en la misma operación. */
  private cancelarLa(
    donde: { codigo: string; titularId?: number },
    quien: { canceladaPorId: number; canceladaEn: Date },
    decidir: (reserva: ReservaParaCancelar) => DecisionDeCancelacion,
  ) {
    return this.prisma.$transaction(async (tx) => {
      // Un pago, el check-in o la otra confirmación esperan este bloqueo antes de leer.
      await tx.$queryRaw`SELECT id FROM reserva WHERE codigo = ${donde.codigo} FOR UPDATE`;
      const fila = await tx.reserva.findFirst({
        where: donde,
        select: CAMPOS,
      });
      if (!fila) throw new ReservaNoEncontradaError();
      const decision = decidir(aReserva(fila));
      await tx.reserva.update({
        where: { id: fila.id, estado: fila.estado },
        data: { estado: 'CANCELADA', venceEn: null },
      });
      // La base exige al cerrar la transacción el detalle de cada turno, que cuadre con el total.
      await tx.cancelacionDeReserva.create({
        data: aFila(fila, quien, decision),
      });
      // Se guardan antes de pedirlas: la tarea de devoluciones las pide a la pasarela.
      await tx.devolucionEnLinea.createMany({
        data: decision.devolucionesPorLaPasarela.map(
          ({ intentoId, monto }) => ({
            intentoDePagoId: intentoId,
            motivo: 'CANCELACION' as const,
            monto: monto.enSoles(),
          }),
        ),
      });
      return { decision, titularId: fila.titularId };
    });
  }
}

function aReserva(fila: Fila): ReservaParaCancelar {
  return {
    ...(fila.solicitudInvitada && { invitada: true }),
    estado: fila.estado,
    inicio: fila.inicio,
    venceEn: fila.venceEn,
    adelanto: aMonto(fila.adelanto),
    pagado: pagadoAplicableDeLasFilas(fila.pagos, fila.recortes),
    pagos: pagosDisponiblesParaPasarela(
      fila.pagos,
      devueltoAlCreditoEnRecortes(fila.recortes),
    ),
    rangos: fila.reglaDeCancelacion.rangos,
    turnos: fila.turnos.map(({ inicio, adelanto }) => ({
      inicio,
      adelanto: aMonto(adelanto),
    })),
  };
}

function aFila(
  fila: Pick<Fila, 'id' | 'turnos'>,
  {
    canceladaPorId,
    canceladaEn,
  }: { canceladaPorId: number; canceladaEn: Date },
  decision: DecisionDeCancelacion,
): Prisma.CancelacionDeReservaUncheckedCreateInput {
  return {
    reservaId: fila.id,
    canceladaPorId,
    canceladaEn,
    minutosDeAnticipacion: decision.minutosDeAnticipacion,
    desdeHoras: decision.desdeHoras,
    porcentaje: decision.porcentaje,
    pagado: decision.pagado.enSoles(),
    devolucionEnDinero: decision.devolucionEnDinero.enSoles(),
    devolucionEnCredito: decision.devolucionEnCredito.enSoles(),
    devolucionPorLaPasarela: decision.devolucionPorLaPasarela.enSoles(),
    devolucionAlCredito: decision.devolucionAlCredito.enSoles(),
    retenido: decision.retenido.enSoles(),
    motivo: decision.motivo,
    descripcion: decision.descripcion,
    turnos: { create: aTurnosCancelados(fila.turnos, decision.turnos) },
  };
}

/** Lo decidido de cada turno, unido a su fila por su inicio. */
function aTurnosCancelados(
  filas: Fila['turnos'],
  turnos: DecisionDeCancelacion['turnos'],
): Prisma.CancelacionDeTurnoUncheckedCreateWithoutCancelacionInput[] {
  const idDelTurno = new Map(
    filas.map(({ id, inicio }) => [inicio.getTime(), id]),
  );
  return turnos.map((turno) => {
    const turnoDeReservaId = idDelTurno.get(turno.inicio.getTime());
    if (turnoDeReservaId === undefined)
      throw new Error('La cancelación trae un turno que la reserva no tiene.');
    return {
      turnoDeReservaId,
      minutosDeAnticipacion: turno.minutosDeAnticipacion,
      desdeHoras: turno.desdeHoras,
      porcentaje: turno.porcentaje,
      anticipo: turno.anticipo.enSoles(),
      devuelto: turno.devuelto.enSoles(),
      retenido: turno.retenido.enSoles(),
    };
  });
}
