import { Inject, Injectable } from '@nestjs/common';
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
import { indiceUnicoViolado } from '../../../../compartido/infraestructura/prisma/indice-unico-violado';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type { CompensacionPorAtender } from '../../dominio/atencion-de-compensacion';
import { CompensacionNoEncontradaError } from '../../dominio/compensacion-no-encontrada.error';
import type {
  CompensacionAtendida,
  CompensacionEnLista,
  RegistroDeCompensaciones,
} from '../../dominio/registro-de-compensaciones.repository';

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

function aCompensacion(fila: Fila): CompensacionPorAtender {
  const enCredito = fila.devolucionEnCredito.greaterThan(0);
  return {
    forma: enCredito ? 'CREDITO' : 'DINERO',
    importe: aMonto(
      enCredito ? fila.devolucionEnCredito : fila.devolucionEnDinero,
    ),
    entregado: Monto.desdeCentimos(
      fila.devoluciones.reduce(
        (suma, { monto }) => suma + aMonto(monto).centimos,
        0,
      ),
    ),
    creditoHabilitado: fila.credito !== null,
  };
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
  ) {}

  async pendientes(): Promise<CompensacionEnLista[]> {
    const filas = await this.prisma.cancelacionDeReserva.findMany({
      where: {
        OR: [
          { devolucionEnDinero: { gt: 0 } },
          { devolucionEnCredito: { gt: 0 }, credito: null },
        ],
      },
      select: CAMPOS,
      orderBy: [{ canceladaEn: 'asc' }, { reservaId: 'asc' }],
      take: TOPE_DE_PENDIENTES,
    });
    return filas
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
  }

  async registrarDevolucion(
    codigo: string,
    { personalId, en }: { personalId: number; en: Date },
    decidir: (compensacion: CompensacionPorAtender) => Cobro,
  ): Promise<CompensacionAtendida> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const fila = await this.bloquear(tx, codigo);
        const compensacion = aCompensacion(fila);
        const entrega = decidir(compensacion);
        await tx.devolucionEntregada.create({
          data: {
            reservaId: fila.reservaId,
            monto: entrega.monto.enSoles(),
            metodo: entrega.metodo,
            numeroOperacion: entrega.numeroOperacion,
            entregadaPorId: personalId,
            entregadaEn: en,
          },
        });
        return {
          titularId: fila.reserva.titularId,
          importe: compensacion.importe,
          entregado: Monto.desdeCentimos(
            compensacion.entregado.centimos + entrega.monto.centimos,
          ),
        };
      });
    } catch (error) {
      if (
        indiceUnicoViolado(error) ===
        'devolucion_entregada_numero_operacion_key'
      )
        throw new ConflictoError(
          'El número de operación ya se usó en otra devolución.',
          {
            numeroOperacion:
              'El número de operación ya se usó en otra devolución.',
          },
        );
      throw error;
    }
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

  async creditoDisponible(titularId: number): Promise<Monto> {
    const { _sum } = await this.prisma.creditoHabilitado.aggregate({
      where: { titularId },
      _sum: { monto: true },
    });
    return _sum.monto ? aMonto(_sum.monto) : Monto.desdeCentimos(0);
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
