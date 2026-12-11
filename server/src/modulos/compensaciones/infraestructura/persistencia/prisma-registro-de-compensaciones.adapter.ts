import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import {
  metodoDelLocal,
  type Cobro,
} from '../../../../compartido/dominio/cobro';
import { ConflictoError } from '../../../../compartido/dominio/dominio.error';
import { Monto } from '../../../../compartido/dominio/monto.value-object';
import {
  clienteDescifrado,
  COLUMNAS_DEL_CLIENTE,
} from '../../../../compartido/infraestructura/cifrado/nombre-del-autor';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import { creditoDisponible } from '../../../../compartido/infraestructura/prisma/credito-disponible';
import { indiceUnicoViolado } from '../../../../compartido/infraestructura/prisma/indice-unico-violado';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import {
  EmitirComprobantesUseCase,
  intentarEmitirDeDevolucion,
} from '../../../comprobantes/api-comprobantes';
import type { CompensacionPorAtender } from '../../dominio/atencion-de-compensacion';
import { CompensacionNoEncontradaError } from '../../dominio/compensacion-no-encontrada.error';
import type {
  CompensacionAtendida,
  CompensacionEnLista,
  RegistroDeCompensaciones,
} from '../../dominio/registro-de-compensaciones.repository';
import {
  ausenciasPendientes,
  entregarDevolucionDeAusencia,
} from './compensaciones-de-ausencias';
import {
  entregarDevolucionDeRecorte,
  recortesPendientes,
} from './compensaciones-de-recortes';

// Lo pendiente de un local no llega a tanto; el tope solo evita una consulta sin límite.
const TOPE_DE_PENDIENTES = 500;

const CAMPOS = {
  reservaId: true,
  canceladaEn: true,
  motivo: true,
  devolucionEnDinero: true,
  devolucionEnCredito: true,
  credito: { select: { reservaId: true } },
  devoluciones: { select: { monto: true } },
  reserva: {
    select: {
      codigo: true,
      titularId: true,
      inicio: true,
      fin: true,
      cancha: { select: { nombre: true } },
      titular: { select: COLUMNAS_DEL_CLIENTE },
      // Una reserva cancelada no tiene cobros de material: el último pago es del turno.
      pagos: {
        select: { metodo: true },
        orderBy: { registradoEn: 'desc' },
        take: 1,
      },
    },
  },
} satisfies Prisma.CancelacionDeReservaSelect;

type Fila = Prisma.CancelacionDeReservaGetPayload<{ select: typeof CAMPOS }>;
type Transaccion = Prisma.TransactionClient;

const sumarEntregado = (filas: { monto: Prisma.Decimal }[]) =>
  Monto.desdeCentimos(
    filas.reduce((suma, { monto }) => suma + aMonto(monto).centimos, 0),
  );

function aCompensacion(fila: Fila): CompensacionPorAtender {
  const enCredito = fila.devolucionEnCredito.greaterThan(0);
  return {
    forma: enCredito ? 'CREDITO' : 'DINERO',
    importe: aMonto(
      enCredito ? fila.devolucionEnCredito : fila.devolucionEnDinero,
    ),
    entregado: sumarEntregado(fila.devoluciones),
    creditoHabilitado: fila.credito !== null,
  };
}

const OPERACION_REPETIDA = 'El número de operación ya se usó en otra devolución.';

function relanzarSiOperacionRepetida(error: unknown, indice: string): never {
  if (indiceUnicoViolado(error) === indice) {
    throw new ConflictoError(OPERACION_REPETIDA, {
      numeroOperacion: OPERACION_REPETIDA,
    });
  }
  throw error;
}

const sinAtender = (c: CompensacionPorAtender) =>
  c.forma === 'CREDITO'
    ? !c.creditoHabilitado
    : c.entregado.centimos < c.importe.centimos;

/** Las compensaciones sobre PostgreSQL; cada registro bloquea su cancelación hasta terminar. */
@Injectable()
export class PrismaRegistroDeCompensacionesAdapter implements RegistroDeCompensaciones {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
    @Optional() private readonly comprobantes?: EmitirComprobantesUseCase,
  ) {}

  async pendientes(): Promise<CompensacionEnLista[]> {
    const [filas, deRecortes, deAusencias] = await Promise.all([
      this.prisma.cancelacionDeReserva.findMany({
        where: {
          OR: [
            { devolucionEnDinero: { gt: 0 } },
            { devolucionEnCredito: { gt: 0 }, credito: null },
          ],
        },
        select: CAMPOS,
        orderBy: [{ canceladaEn: 'asc' }, { reservaId: 'asc' }],
        take: TOPE_DE_PENDIENTES,
      }),
      recortesPendientes(this.prisma, this.cifrador),
      ausenciasPendientes(this.prisma, this.cifrador),
    ]);
    const deCancelaciones = filas
      .map((fila) => ({ fila, compensacion: aCompensacion(fila) }))
      .filter(({ compensacion }) => sinAtender(compensacion))
      .map(({ fila, compensacion }) => ({
        ...compensacion,
        codigo: fila.reserva.codigo,
        cliente: clienteDescifrado(this.cifrador, fila.reserva.titular),
        cancha: fila.reserva.cancha.nombre,
        inicio: fila.reserva.inicio,
        fin: fila.reserva.fin,
        motivo: fila.motivo,
        canceladaEn: fila.canceladaEn,
        metodoDelPago: fila.reserva.pagos[0]
          ? metodoDelLocal(fila.reserva.pagos[0].metodo)
          : null,
      }));
    return [...deCancelaciones, ...deRecortes, ...deAusencias].sort(
      (a, b) => a.canceladaEn.getTime() - b.canceladaEn.getTime(),
    );
  }

  async registrarDevolucion(
    codigo: string,
    { personalId, en }: { personalId: number; en: Date },
    decidir: (compensacion: CompensacionPorAtender) => Cobro,
  ): Promise<CompensacionAtendida> {
    try {
      const { atendida, entregadaId } = await this.prisma.$transaction(
        async (tx) => {
          const fila = await this.bloquear(tx, codigo);
          const compensacion = aCompensacion(fila);
          const entrega = decidir(compensacion);
          const creada = await tx.devolucionEntregada.create({
            data: {
              reservaId: fila.reservaId,
              monto: entrega.monto.enSoles(),
              redondeo: entrega.redondeo.enSoles(),
              metodo: entrega.metodo,
              numeroOperacion: entrega.numeroOperacion,
              entregadaPorId: personalId,
              entregadaEn: en,
            },
            select: { id: true },
          });
          return {
            entregadaId: creada.id,
            atendida: {
              titularId: fila.reserva.titularId,
              importe: compensacion.importe,
              entregado: Monto.desdeCentimos(
                compensacion.entregado.centimos + entrega.monto.centimos,
              ),
            },
          };
        },
      );
      await intentarEmitirDeDevolucion(this.comprobantes, { entregadaId });
      return atendida;
    } catch (error) {
      relanzarSiOperacionRepetida(
        error,
        'devolucion_entregada_numero_operacion_key',
      );
    }
  }

  async registrarDevolucionDeRecorte(
    recorteId: number,
    quien: { personalId: number; en: Date },
    decidir: (compensacion: CompensacionPorAtender) => Cobro,
  ): Promise<CompensacionAtendida & { codigo: string }> {
    const { atendida, devolucionId } = await entregarDevolucionDeRecorte(
      this.prisma,
      recorteId,
      quien,
      decidir,
    );
    await intentarEmitirDeDevolucion(this.comprobantes, {
      recorteId: devolucionId,
    });
    return atendida;
  }

  async registrarDevolucionDeAusencia(
    ausenciaId: number,
    quien: { personalId: number; en: Date },
    decidir: (compensacion: CompensacionPorAtender) => Cobro,
  ): Promise<CompensacionAtendida & { codigo: string }> {
    const { atendida, devolucionId } = await entregarDevolucionDeAusencia(
      this.prisma,
      ausenciaId,
      quien,
      decidir,
    );
    await intentarEmitirDeDevolucion(this.comprobantes, {
      ausenciaId: devolucionId,
    });
    return atendida;
  }

  habilitarCredito(
    codigo: string,
    { personalId, en }: { personalId: number; en: Date },
    exigir: (compensacion: CompensacionPorAtender) => void,
  ): Promise<CompensacionAtendida> {
    return this.prisma.$transaction(async (tx) => {
      const fila = await this.bloquear(tx, codigo);
      const compensacion = aCompensacion(fila);
      exigir(compensacion);
      await tx.creditoHabilitado.create({
        data: {
          reservaId: fila.reservaId,
          titularId: fila.reserva.titularId,
          monto: compensacion.importe.enSoles(),
          habilitadoPorId: personalId,
          habilitadoEn: en,
        },
      });
      return { titularId: fila.reserva.titularId, ...compensacion };
    });
  }

  creditoDisponible(titularId: number): Promise<Monto> {
    return creditoDisponible(this.prisma, titularId);
  }

  /** La otra persona que atiende la misma compensación espera este bloqueo antes de leer. */
  private async bloquear(tx: Transaccion, codigo: string): Promise<Fila> {
    await tx.$queryRaw`SELECT x.reserva_id FROM cancelacion_de_reserva x JOIN reserva r ON r.id = x.reserva_id WHERE r.codigo = ${codigo} FOR UPDATE OF x`;
    const fila = await tx.cancelacionDeReserva.findFirst({
      where: { reserva: { codigo } },
      select: CAMPOS,
    });
    const sinNadaQueDevolver =
      !fila ||
      (fila.devolucionEnDinero.isZero() && fila.devolucionEnCredito.isZero());
    if (sinNadaQueDevolver) throw new CompensacionNoEncontradaError();
    return fila;
  }
}
