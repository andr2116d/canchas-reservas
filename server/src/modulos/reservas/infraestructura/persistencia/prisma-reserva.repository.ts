import { reservasVisibles } from '../../../../compartido/infraestructura/prisma/reservas-visibles';
import { CIFRADOR, type Cifrador } from '../../../../compartido/aplicacion/cifrador.port';
import { Inject, Injectable, Optional } from '@nestjs/common';
import { exclusionViolada } from '../../../../compartido/infraestructura/prisma/exclusion-violada';
import { indiceUnicoViolado } from '../../../../compartido/infraestructura/prisma/indice-unico-violado';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import { Monto } from '../../../../compartido/dominio/monto.value-object';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import { CodigoRepetidoError } from '../../dominio/codigo-repetido.error';
import type {
  AccesoParaSeparar,
  CargoPorMaterialGuardado,
  DatosDeReservaInvitada,
  LimitesDePendientes,
  ReservaExpirada,
  ReservaGuardada,
  ReservaNueva,
  ReservaRepository,
} from '../../dominio/reserva.repository';
import { TurnoNoDisponibleError } from '../../dominio/turno-no-disponible.error';
import { rechazarOperacionRepetida } from './prisma-pagos-de-reservas.adapter';
import { crearReservaEn } from './crear-reserva-en-prisma';
import { crearReservaInvitadaEn } from './crear-reserva-invitada-en-prisma';
import { RepartoDeCorreos } from '../../../correo/api-correo';
import {
  EmitirComprobantesUseCase,
  intentarEmitirDePago,
} from '../../../comprobantes/api-comprobantes';
import { descuentoDeRecortes, RECORTES_DE_LA_RESERVA } from './pagos-del-turno';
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
  turnos: {
    select: {
      inicio: true,
      fin: true,
      precio: true,
      adelanto: true,
      liberadoEn: true,
    },
    orderBy: { inicio: 'asc' },
  },
  recortes: RECORTES_DE_LA_RESERVA,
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
      devolucionAlCredito: true,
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
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
    private readonly reparto: RepartoDeCorreos,
    @Optional() private readonly comprobantes?: EmitirComprobantesUseCase,
  ) {}

  async crear(
    reserva: ReservaNueva,
    limites: LimitesDePendientes,
  ): Promise<ReservaExpirada[]> {
    try {
      const { expiradas, pagoId } = await this.prisma.$transaction((tx) =>
        crearReservaEn(tx, reserva, limites, this.cifrador),
      );
      await intentarEmitirDePago(this.comprobantes, pagoId);
      return expiradas;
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

  async crearInvitada(datos: DatosDeReservaInvitada, acceso: AccesoParaSeparar, limites: LimitesDePendientes) {
    try {
      const resultado = await this.prisma.$transaction((tx) => crearReservaInvitadaEn(tx, { datos, acceso, limites, cifrador: this.cifrador }));
      if (resultado.creada) void this.reparto.disparar();
      return resultado;
    } catch (error) {
      if (exclusionViolada(error, 'reserva_sin_cruces_excl')) throw new TurnoNoDisponibleError();
      if (indiceUnicoViolado(error) === 'reserva_codigo_key') throw new CodigoRepetidoError();
      throw error;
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
    turnos: fila.turnos.map(({ inicio, fin, precio, adelanto, liberadoEn }) => ({
      inicio,
      fin,
      precio: aMonto(precio),
      adelanto: aMonto(adelanto),
      ...(liberadoEn !== null && { liberado: true }),
    })),
    descuentoDeRecortes: totalDescuentoDeRecortes(fila.recortes),
    cargoPorMaterial: aCargo(fila.devolucionDeMaterial),
    reubicacion: fila.reubicaciones[0] ?? null,
    ventanaDeLlegada: fila.ventanaDeLlegada,
    cancelacion: aCancelacion(fila.cancelacion),
  };
}

function totalDescuentoDeRecortes(recortes: FilaDeReserva['recortes']): Monto {
  const { retenido, devuelto } = descuentoDeRecortes(recortes);
  return Monto.desdeCentimos(retenido + devuelto);
}

function aCancelacion(
  cancelacion: FilaDeReserva['cancelacion'],
): ReservaGuardada['cancelacion'] {
  if (!cancelacion) return null;
  return {
    canceladaEn: cancelacion.canceladaEn,
    devolucionEnDinero: aMonto(cancelacion.devolucionEnDinero),
    devolucionEnCredito: aMonto(cancelacion.devolucionEnCredito),
    devolucionPorLaPasarela: aMonto(cancelacion.devolucionPorLaPasarela),
    devolucionAlCredito: aMonto(cancelacion.devolucionAlCredito),
    retenido: aMonto(cancelacion.retenido),
    entregado: Monto.desdeCentimos(
      cancelacion.devoluciones.reduce(
        (suma, { monto }) => suma + aMonto(monto).centimos,
        0,
      ),
    ),
    creditoHabilitado: cancelacion.credito !== null,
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
