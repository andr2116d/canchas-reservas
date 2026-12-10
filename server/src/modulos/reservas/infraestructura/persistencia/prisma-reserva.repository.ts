import { reservasVisibles } from '../../../../compartido/infraestructura/prisma/reservas-visibles';
import { Injectable } from '@nestjs/common';
import { exclusionViolada } from '../../../../compartido/infraestructura/prisma/exclusion-violada';
import { indiceUnicoViolado } from '../../../../compartido/infraestructura/prisma/indice-unico-violado';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import { Monto } from '../../../../compartido/dominio/monto.value-object';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import { CodigoRepetidoError } from '../../dominio/codigo-repetido.error';
import { LimiteDePendientesError } from '../../dominio/limite-de-pendientes.error';
import type {
  CargoPorMaterialGuardado,
  LimitesDePendientes,
  ReservaExpirada,
  ReservaGuardada,
  ReservaNueva,
  ReservaRepository,
} from '../../dominio/reserva.repository';
import { TurnoNoDisponibleError } from '../../dominio/turno-no-disponible.error';
import { TurnosPendientesError } from '../../dominio/turnos-pendientes.error';
import { esperarTurnoEnLaCancha } from './candado-de-la-cancha';
import { exigirCanchaComoSeEligio } from './cancha-de-la-reserva';
import { rechazarOperacionRepetida } from './prisma-pagos-de-reservas.adapter';
import { vencerPendientes } from './vencer-pendientes';

const DETALLE = {
  cancha: { select: { nombre: true, tipo: true, tieneIluminacion: true } },
  ventanaDeLlegada: { select: { minutosAntes: true, minutosDespues: true } },
  reglaDeCancelacion: { include: { rangos: true } },
  adicionalesPedidos: {
    include: { adicional: { select: { nombre: true, precio: true } } },
    orderBy: { adicionalId: 'asc' },
  },
  pagos: {
    select: {
      concepto: true,
      monto: true,
      redondeo: true,
      metodo: true,
      registradoEn: true,
    },
    orderBy: [{ registradoEn: 'asc' }, { id: 'asc' }],
  },
  devolucionDeMaterial: {
    select: {
      total: true,
      estadoDelCargo: true,
      decisionDelCargo: true,
      materiales: {
        select: {
          nombre: true,
          unidadesConCargo: true,
          precioPorUnidad: true,
          subtotal: true,
        },
        orderBy: { adicionalId: 'asc' },
      },
    },
  },
  reubicaciones: {
    select: { canchaAnterior: true, reubicadaEn: true, motivo: true },
    orderBy: [{ reubicadaEn: 'desc' }, { id: 'desc' }],
    take: 1,
  },
  cancelacion: {
    select: {
      canceladaEn: true,
      devolucionEnDinero: true,
      devolucionEnCredito: true,
      devolucionPorLaPasarela: true,
      retenido: true,
      devoluciones: { select: { monto: true } },
      credito: { select: { reservaId: true } },
    },
  },
} as const satisfies Prisma.ReservaInclude;

type FilaDeReserva = Prisma.ReservaGetPayload<{ include: typeof DETALLE }>;

/** Reservas sobre PostgreSQL: la base impide que dos reservas que retienen su turno se pisen. */
@Injectable()
export class PrismaReservaRepository implements ReservaRepository {
  constructor(private readonly prisma: PrismaService) {}

  async crear(
    reserva: ReservaNueva,
    limites: LimitesDePendientes,
  ): Promise<ReservaExpirada[]> {
    try {
      return await this.prisma.$transaction((tx) =>
        this.crearEn(tx, reserva, limites),
      );
    } catch (error) {
      if (exclusionViolada(error, 'reserva_sin_cruces_excl'))
        throw new TurnoNoDisponibleError();
      if (indiceUnicoViolado(error) === 'reserva_codigo_key')
        throw new CodigoRepetidoError();
      return rechazarOperacionRepetida(
        this.prisma,
        error,
        reserva.cobro?.numeroOperacion ?? null,
      );
    }
  }

  expirarVencidas(ahora: Date): Promise<ReservaExpirada[]> {
    return this.prisma.$transaction((tx) => vencerPendientes(tx, {}, ahora));
  }

  async delTitular(
    titularId: number,
    codigo: string,
    incluirVinculadas = false,
  ): Promise<ReservaGuardada | undefined> {
    const fila = await this.prisma.reserva.findFirst({
      where: {
        codigo,
        ...(incluirVinculadas
          ? await reservasVisibles(this.prisma, titularId)
          : { titularId }),
      },
      include: DETALLE,
    });
    return fila
      ? {
          ...aGuardada(fila),
          ...(fila.titularId !== titularId ? { soloConsulta: true } : {}),
        }
      : undefined;
  }

  /**
   * Con la cuenta bloqueada, expira las pendientes vencidas que estorban (las del titular y
   * las que chocan con el turno), cuenta las pendientes vigentes, guarda y devuelve las expiradas.
   */
  private async crearEn(
    tx: Prisma.TransactionClient,
    reserva: ReservaNueva,
    limites: LimitesDePendientes,
  ): Promise<ReservaExpirada[]> {
    const { titularId, canchaId, inicio, fin, creadaEn } = reserva;
    await tx.$queryRaw`SELECT id FROM usuario WHERE id = ${titularId} FOR UPDATE`;
    await esperarTurnoEnLaCancha(tx, canchaId);
    await exigirCanchaComoSeEligio(tx, reserva);
    const expiradas = await vencerPendientes(
      tx,
      {
        OR: [
          { titularId },
          { canchaId, inicio: { lt: fin }, fin: { gt: inicio } },
        ],
      },
      creadaEn,
    );
    if (!reserva.cobro) await exigirLimites(tx, reserva, limites);
    // La ventana que rige es la última agregada, igual que la que muestra administración.
    const ventana = await tx.ventanaDeLlegada.findFirst({
      where: { guardadoEn: { lte: creadaEn } },
      orderBy: { id: 'desc' },
      select: { id: true },
    });
    await tx.reserva.create({
      data: { ...aFila(reserva), ventanaDeLlegadaId: ventana?.id },
    });
    return expiradas;
  }
}

/**
 * Lo que la cuenta ya tiene esperando pago, contado con la cuenta bloqueada: no más reservas que
 * el máximo y, desde la web, no más turnos que el tope sumando todas.
 */
async function exigirLimites(
  tx: Prisma.TransactionClient,
  { titularId, turnos }: ReservaNueva,
  limites: LimitesDePendientes,
) {
  const pendiente = { titularId, estado: 'PENDIENTE_DE_PAGO' } as const;
  const reservas = await tx.reserva.count({ where: pendiente });
  if (reservas >= limites.reservas)
    throw new LimiteDePendientesError(limites.reservas);
  if (limites.turnos === undefined) return;
  const enEspera = await tx.turnoDeReserva.count({
    where: { reserva: pendiente },
  });
  if (enEspera + turnos.length > limites.turnos)
    throw new TurnosPendientesError(limites.turnos, enEspera);
}

function aFila({
  adicionalIds,
  canchaElegida: _comoSeEligio,
  precio,
  adelanto,
  creadaEn,
  cobro,
  turnos,
  ...resto
}: ReservaNueva): Prisma.ReservaUncheckedCreateInput {
  return {
    ...resto,
    estado: cobro ? 'CONFIRMADA' : 'PENDIENTE_DE_PAGO',
    precio: precio.enSoles(),
    adelanto: adelanto.enSoles(),
    creadoEn: creadaEn,
    pagos: cobro
      ? {
          create: {
            concepto: 'ADELANTO',
            monto: cobro.monto.enSoles(),
            redondeo: cobro.redondeo.enSoles(),
            metodo: cobro.metodo,
            numeroOperacion: cobro.numeroOperacion,
            registradoPorId: resto.creadaPorId,
            registradoEn: creadaEn,
          },
        }
      : undefined,
    adicionalesPedidos: {
      create: adicionalIds.map((adicionalId) => ({ adicionalId })),
    },
    turnos: {
      create: turnos.map((turno) => ({
        inicio: turno.inicio,
        fin: turno.fin,
        precio: turno.precio.enSoles(),
        adelanto: turno.adelanto.enSoles(),
      })),
    },
  };
}

function aGuardada(fila: FilaDeReserva): ReservaGuardada {
  return {
    codigo: fila.codigo,
    estado: fila.estado,
    cancha: fila.cancha,
    inicio: fila.inicio,
    fin: fila.fin,
    precio: aMonto(fila.precio),
    porcentajeDeAdelanto: fila.porcentajeDeAdelanto,
    adelanto: aMonto(fila.adelanto),
    venceEn: fila.venceEn,
    canal: fila.canal,
    creadaEn: fila.creadoEn,
    rangos: fila.reglaDeCancelacion.rangos.map(
      ({ desdeHoras, porcentaje, ofreceCredito }) => ({
        desdeHoras,
        porcentaje,
        ofreceCredito,
      }),
    ),
    adicionales: fila.adicionalesPedidos.map(({ adicional }) => ({
      nombre: adicional.nombre,
      precio: aMonto(adicional.precio),
    })),
    pagos: fila.pagos.map((pago) => ({
      ...pago,
      monto: aMonto(pago.monto),
      redondeo: aMonto(pago.redondeo),
    })),
    cargoPorMaterial: aCargo(fila.devolucionDeMaterial),
    reubicacion: fila.reubicaciones[0] ?? null,
    ventanaDeLlegada: fila.ventanaDeLlegada,
    cancelacion: fila.cancelacion && {
      canceladaEn: fila.cancelacion.canceladaEn,
      devolucionEnDinero: aMonto(fila.cancelacion.devolucionEnDinero),
      devolucionEnCredito: aMonto(fila.cancelacion.devolucionEnCredito),
      devolucionPorLaPasarela: aMonto(fila.cancelacion.devolucionPorLaPasarela),
      retenido: aMonto(fila.cancelacion.retenido),
      entregado: Monto.desdeCentimos(
        fila.cancelacion.devoluciones.reduce(
          (suma, { monto }) => suma + aMonto(monto).centimos,
          0,
        ),
      ),
      creditoHabilitado: fila.cancelacion.credito !== null,
    },
  };
}

function aCargo(
  devolucion: FilaDeReserva['devolucionDeMaterial'],
): CargoPorMaterialGuardado | null {
  if (!devolucion) return null;
  return {
    total: aMonto(devolucion.total),
    estado: devolucion.estadoDelCargo,
    decision: devolucion.decisionDelCargo,
    materiales: devolucion.materiales.map((material) => ({
      nombre: material.nombre,
      unidadesConCargo: material.unidadesConCargo,
      precioPorUnidad: aMonto(material.precioPorUnidad),
      subtotal: aMonto(material.subtotal),
    })),
  };
}
