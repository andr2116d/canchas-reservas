import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../compartido/aplicacion/cifrador.port';
import {
  NoEncontradoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import {
  leerPagina,
  opcional,
  rangoDeDiasDeLima,
} from '../../../compartido/dominio/consulta-paginada';
import {
  COLUMNAS_DEL_AUTOR,
  nombreDelAutor,
} from '../../../compartido/infraestructura/cifrado/nombre-del-autor';
import { PrismaService } from '../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../generated/prisma/client';

export type EstadoDeVerificacionFiltro =
  | 'PENDIENTE'
  | 'VERIFICADO'
  | 'OBSERVADO';

export interface FiltrosDePagosDigitales {
  estado?: EstadoDeVerificacionFiltro;
  desde?: string;
  hasta?: string;
  pagina?: string;
}

export interface DecisionDeVerificacion {
  estado: 'VERIFICADO' | 'OBSERVADO';
  observacion?: string;
}

const POR_PAGINA = 15;
const PENDIENTE_O_SIN_ESTADO = [
  { estadoDeVerificacion: 'PENDIENTE' as const },
  { estadoDeVerificacion: null },
];

const SELECT_PAGO_DIGITAL = {
  id: true,
  concepto: true,
  monto: true,
  metodo: true,
  numeroOperacion: true,
  registradoEn: true,
  estadoDeVerificacion: true,
  verificadoEn: true,
  observacionDeVerificacion: true,
  evidencia: { select: { id: true } },
  registradoPor: { select: COLUMNAS_DEL_AUTOR },
  verificadoPor: { select: COLUMNAS_DEL_AUTOR },
  reserva: {
    select: {
      codigo: true,
      cancha: { select: { nombre: true } },
      titular: { select: COLUMNAS_DEL_AUTOR },
    },
  },
} satisfies Prisma.PagoSelect;

type FilaDigital = Prisma.PagoGetPayload<{ select: typeof SELECT_PAGO_DIGITAL }>;

function leerPaginaDigital(valor?: string): number {
  try {
    return opcional(valor, leerPagina) ?? 1;
  } catch {
    throw new ReglaInvalidaError({ pagina: 'Elige una página válida.' });
  }
}

function filtroDeEstado(
  baseWhere: Prisma.PagoWhereInput,
  estado?: EstadoDeVerificacionFiltro,
): Prisma.PagoWhereInput {
  if (!estado) return baseWhere;
  if (estado === 'PENDIENTE') {
    return { ...baseWhere, OR: PENDIENTE_O_SIN_ESTADO };
  }
  return { ...baseWhere, estadoDeVerificacion: estado };
}

function mapearPagoDigital(cifrador: Cifrador, fila: FilaDigital) {
  return {
    id: fila.id,
    codigoReserva: fila.reserva.codigo,
    cancha: fila.reserva.cancha.nombre,
    cliente: nombreDelAutor(cifrador, fila.reserva.titular),
    concepto: fila.concepto,
    monto: fila.monto.toFixed(2),
    metodo: fila.metodo,
    numeroOperacion: fila.numeroOperacion,
    registradoPor: nombreDelAutor(cifrador, fila.registradoPor),
    registradoEn: fila.registradoEn.toISOString(),
    tieneEvidencia: fila.evidencia !== null,
    estadoDeVerificacion: fila.estadoDeVerificacion ?? 'PENDIENTE',
    verificadoPor: fila.verificadoPor
      ? nombreDelAutor(cifrador, fila.verificadoPor)
      : null,
    verificadoEn: fila.verificadoEn?.toISOString() ?? null,
    observacionDeVerificacion: fila.observacionDeVerificacion,
  };
}

/** Lista y concilia cobros presenciales de Yape y Plin con su evidencia fotográfica en S3. */
@Injectable()
export class PagosDigitalesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async listar(filtros: FiltrosDePagosDigitales) {
    const { desde, antesDe } = rangoDeDiasDeLima(filtros.desde, filtros.hasta);
    const pagina = leerPaginaDigital(filtros.pagina);
    const baseWhere: Prisma.PagoWhereInput = {
      intentoDePagoId: null,
      metodo: { in: ['YAPE', 'PLIN'] },
      registradoEn: { gte: desde, lt: antesDe },
    };
    const where = filtroDeEstado(baseWhere, filtros.estado);
    const [filas, total, pendientes, verificados, observados] =
      await this.prisma.$transaction([
        this.prisma.pago.findMany({
          where,
          skip: (pagina - 1) * POR_PAGINA,
          take: POR_PAGINA,
          orderBy: [{ registradoEn: 'desc' }, { id: 'desc' }],
          select: SELECT_PAGO_DIGITAL,
        }),
        this.prisma.pago.count({ where }),
        this.prisma.pago.count({
          where: { ...baseWhere, OR: PENDIENTE_O_SIN_ESTADO },
        }),
        this.prisma.pago.count({
          where: { ...baseWhere, estadoDeVerificacion: 'VERIFICADO' },
        }),
        this.prisma.pago.count({
          where: { ...baseWhere, estadoDeVerificacion: 'OBSERVADO' },
        }),
      ]);
    return {
      pagos: filas.map((fila) => mapearPagoDigital(this.cifrador, fila)),
      resumen: { pendientes, verificados, observados },
      pagina,
      paginas: Math.max(1, Math.ceil(total / POR_PAGINA)),
    };
  }

  async verificar(
    pagoId: number,
    administradorId: number,
    decision: DecisionDeVerificacion,
  ) {
    const observacion = decision.observacion?.trim() || null;
    if (
      decision.estado === 'OBSERVADO' &&
      (!observacion || observacion.length < 3)
    ) {
      throw new ReglaInvalidaError({
        observacion: 'Indica el motivo por el cual observas este pago.',
      });
    }
    const pago = await this.prisma.pago.findFirst({
      where: {
        id: pagoId,
        intentoDePagoId: null,
        metodo: { in: ['YAPE', 'PLIN'] },
      },
      select: { id: true },
    });
    if (!pago) {
      throw new NoEncontradoError('No se encontró ese cobro con billetera.');
    }
    const verificadoEn = new Date();
    await this.prisma.pago.update({
      where: { id: pagoId },
      data: {
        estadoDeVerificacion: decision.estado,
        verificadoPorId: administradorId,
        verificadoEn,
        observacionDeVerificacion: observacion,
      },
    });
    return {
      id: pagoId,
      estadoDeVerificacion: decision.estado,
      verificadoEn: verificadoEn.toISOString(),
      observacionDeVerificacion: observacion,
    };
  }
}
