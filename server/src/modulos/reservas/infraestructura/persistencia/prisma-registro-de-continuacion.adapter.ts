import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import { ConflictoError } from '../../../../compartido/dominio/dominio.error';
import { ReservaNoEncontradaError } from '../../../../compartido/dominio/reserva-no-encontrada.error';
import { exclusionViolada } from '../../../../compartido/infraestructura/prisma/exclusion-violada';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import {
  PorcentajeDeAdelanto,
  VENTANA_INICIAL,
} from '../../../adelanto/api-adelanto';
import {
  EmitirComprobantesUseCase,
  intentarEmitirDePago,
} from '../../../comprobantes/api-comprobantes';
import type {
  DecisionDeContinuacion,
  RegistroDeContinuacion,
} from '../../aplicacion/registro-de-continuacion.port';
import { TurnoNoDisponibleError } from '../../dominio/turno-no-disponible.error';
import { esperarTurnoEnLaCancha } from './candado-de-la-cancha';
import { exigirCanchaComoSeEligio } from './cancha-de-la-reserva';
import { rechazarOperacionRepetida } from './prisma-pagos-de-reservas.adapter';
import { registrarPagoPresencialEn } from './registrar-pago-presencial';
import { vencerPendientes } from './vencer-pendientes';

const CAMPOS = {
  id: true,
  codigo: true,
  estado: true,
  inicio: true,
  fin: true,
  canchaId: true,
  porcentajeDeAdelanto: true,
  cancha: { select: { tipo: true } },
  titular: { select: { numeroDocumentoCifrado: true } },
} satisfies Prisma.ReservaSelect;

type ReservaLeida = Prisma.ReservaGetPayload<{ select: typeof CAMPOS }>;

async function datosParaContinuar(
  tx: Prisma.TransactionClient,
  fila: ReservaLeida,
) {
  const [ventana, horario, tarifa] = await Promise.all([
    tx.ventanaDeLlegada.findFirst({
      orderBy: { id: 'desc' },
      select: { minutosDespues: true },
    }),
    tx.horarioDeAtencion.findFirst({
      orderBy: { id: 'desc' },
      select: { id: true },
    }),
    tx.tarifaDeCancha.findFirst({
      where: { tipoDeCancha: fila.cancha.tipo },
      orderBy: { id: 'desc' },
      select: { id: true },
    }),
  ]);
  return {
    ...fila,
    titularTieneDocumento: fila.titular.numeroDocumentoCifrado !== null,
    tolerancia: (ventana ?? VENTANA_INICIAL).minutosDespues,
    horarioId: horario?.id ?? null,
    tarifaId: tarifa?.id ?? null,
  };
}

/** Agrega un turno y registra su cobro de forma atómica con la cancha y la reserva bloqueadas. */
@Injectable()
export class PrismaRegistroDeContinuacionAdapter implements RegistroDeContinuacion {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
    private readonly comprobantes: EmitirComprobantesUseCase,
  ) {}

  async buscar(codigo: string) {
    const fila = await this.prisma.reserva.findUnique({
      where: { codigo },
      select: CAMPOS,
    });
    return fila ? datosParaContinuar(this.prisma, fila) : undefined;
  }

  async continuar(
    codigo: string,
    personalId: number,
    decidir: Parameters<RegistroDeContinuacion['continuar']>[2],
  ) {
    let numeroOperacion: string | null = null;
    try {
      const { pagoId, ...resultado } = await this.prisma.$transaction(
        async (tx) => {
          const fila = await this.bloquear(tx, codigo);
          const reserva = await datosParaContinuar(tx, fila);
          const decision = decidir(reserva);
          numeroOperacion = decision.cobro.numeroOperacion;
          return this.guardar(tx, { reserva, personalId, decision });
        },
      );
      await intentarEmitirDePago(this.comprobantes, pagoId);
      return resultado;
    } catch (error) {
      if (
        exclusionViolada(error, 'reserva_sin_cruces_excl') ||
        error instanceof TurnoNoDisponibleError
      )
        throw new ConflictoError(
          'El siguiente turno ya no está disponible. El cobro no se registró.',
          {},
        );
      return rechazarOperacionRepetida(this.prisma, error, numeroOperacion);
    }
  }

  private async bloquear(tx: Prisma.TransactionClient, codigo: string) {
    const ubicacion = await tx.reserva.findUnique({
      where: { codigo },
      select: { canchaId: true },
    });
    if (!ubicacion) throw new ReservaNoEncontradaError();
    await esperarTurnoEnLaCancha(tx, ubicacion.canchaId);
    await tx.$queryRaw`SELECT id FROM reserva WHERE codigo = ${codigo} FOR UPDATE`;
    const fila = await tx.reserva.findUnique({
      where: { codigo },
      select: CAMPOS,
    });
    if (!fila) throw new ReservaNoEncontradaError();
    if (fila.canchaId !== ubicacion.canchaId)
      throw new ConflictoError(
        'La reserva cambió de cancha. Vuelve a consultar el siguiente turno.',
        {},
      );
    return fila;
  }

  private async guardar(
    tx: Prisma.TransactionClient,
    {
      reserva,
      personalId,
      decision,
    }: {
      reserva: Awaited<ReturnType<typeof datosParaContinuar>>;
      personalId: number;
      decision: DecisionDeContinuacion;
    },
  ) {
    const { turno, ahora, cobro } = decision;
    const { inicio, fin, precio, cancha: canchaElegida } = turno;
    const expiradas = await this.comprobarCancha(tx, turno, ahora);
    const adelanto = PorcentajeDeAdelanto.restaurar(
      reserva.porcentajeDeAdelanto,
    )
      .adelantoDe(cobro.monto)
      .enSoles();
    await tx.reserva.update({
      where: { id: reserva.id },
      data: {
        fin,
        precio: { increment: precio },
        adelanto: { increment: adelanto },
        turnos: { create: { inicio, fin, precio, adelanto } },
      },
    });
    const { pagoId } = await registrarPagoPresencialEn(tx, this.cifrador, {
      reservaId: reserva.id,
      titularTieneDocumento: reserva.titularTieneDocumento,
      concepto: 'SALDO',
      cobro,
      registradoPorId: personalId,
      registradoEn: ahora,
    });
    await tx.ampliacionDeReserva.create({
      data: { pagoId, inicio, fin, cancha: canchaElegida.nombre },
    });
    return { ...decision, expiradas, pagoId };
  }

  private async comprobarCancha(
    tx: Prisma.TransactionClient,
    turno: DecisionDeContinuacion['turno'],
    ahora: Date,
  ) {
    const { cancha: canchaElegida, inicio, fin } = turno;
    const canchaId = canchaElegida.id;
    await exigirCanchaComoSeEligio(tx, {
      canchaId,
      canchaElegida,
      inicio,
      fin,
    });
    const finalizadaQueOcupa = await tx.turnoDeReserva.findFirst({
      where: {
        inicio: { lt: fin },
        fin: { gt: ahora > inicio ? ahora : inicio },
        liberadoEn: null,
        reserva: { canchaId, estado: 'FINALIZADA' },
      },
      select: { id: true },
    });
    if (finalizadaQueOcupa) throw new TurnoNoDisponibleError();
    return vencerPendientes(
      tx,
      { canchaId, inicio: { lt: fin }, fin: { gt: inicio } },
      ahora,
    );
  }
}
