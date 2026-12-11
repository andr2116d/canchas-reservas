import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import { ConflictoError } from '../../../../compartido/dominio/dominio.error';
import {
  COLUMNAS_DEL_AUTOR,
  nombreDelAutor,
} from '../../../../compartido/infraestructura/cifrado/nombre-del-autor';
import { exclusionViolada } from '../../../../compartido/infraestructura/prisma/exclusion-violada';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type {
  PedidoDeReubicacion,
  RegistroDeReubicaciones,
  ReservaParaReubicar,
  ReubicacionGuardada,
} from '../../aplicacion/reubicar-reserva.use-case';
import { ReservaNoEncontradaError } from '../../../../compartido/dominio/reserva-no-encontrada.error';
import { esperarTurnoEnLaCancha } from './candado-de-la-cancha';

const CAMPOS = {
  id: true,
  codigo: true,
  titularId: true,
  estado: true,
  inicio: true,
  fin: true,
  venceEn: true,
  cancha: { select: { id: true, nombre: true, tipo: true } },
  titular: { select: COLUMNAS_DEL_AUTOR },
} satisfies Prisma.ReservaSelect;

type Fila = Prisma.ReservaGetPayload<{ select: typeof CAMPOS }>;
type Transaccion = Prisma.TransactionClient;

const VENCIDA = { codigo: true, titularId: true } as const;

/** Cambia la cancha de una reserva en una transacción, con la reserva bloqueada. */
@Injectable()
export class PrismaRegistroDeReubicacionesAdapter implements RegistroDeReubicaciones {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async buscar(codigo: string) {
    const fila = await this.prisma.reserva.findUnique({
      where: { codigo },
      select: CAMPOS,
    });
    return fila ? this.aReserva(fila) : undefined;
  }

  async reubicar(
    codigo: string,
    pedido: PedidoDeReubicacion,
    exigir: Parameters<RegistroDeReubicaciones['reubicar']>[2],
  ) {
    try {
      return await this.prisma.$transaction((tx) =>
        this.cambiarDeCancha(tx, codigo, pedido, exigir),
      );
    } catch (error) {
      if (exclusionViolada(error, 'reserva_sin_cruces_excl')) {
        const destino = await this.prisma.cancha.findUnique({
          where: { id: pedido.canchaId },
          select: { nombre: true },
        });
        throw new ConflictoError(
          `La ${destino?.nombre ?? 'cancha elegida'} ya se ocupó en ese horario. La reserva sigue en su cancha: elige otra.`,
          {},
        );
      }
      throw error;
    }
  }

  /** Con la reserva bloqueada: la vuelve a comprobar, expira lo vencido que estorba y le cambia la cancha. */
  private async cambiarDeCancha(
    tx: Transaccion,
    codigo: string,
    pedido: PedidoDeReubicacion,
    exigir: Parameters<RegistroDeReubicaciones['reubicar']>[2],
  ): Promise<ReubicacionGuardada> {
    await esperarTurnoEnLaCancha(tx, pedido.canchaId);
    const fila = await this.bloquear(tx, codigo);
    exigir(this.aReserva(fila));
    const cancha = await this.canchaDeDestino(tx, fila, pedido);
    const vencidas = await tx.reserva.updateManyAndReturn({
      where: {
        canchaId: cancha.id,
        estado: 'PENDIENTE_DE_PAGO',
        venceEn: { lte: pedido.reubicadaEn },
        inicio: { lt: fila.fin },
        fin: { gt: fila.inicio },
      },
      data: { estado: 'EXPIRADA', expiradaEn: pedido.reubicadaEn },
      select: VENCIDA,
    });
    // La base rechaza el cambio si otra reserva que ocupa su turno se cruza con esta.
    await tx.reserva.update({
      where: { id: fila.id },
      data: { canchaId: cancha.id },
    });
    await tx.reubicacionDeReserva.create({
      data: {
        reservaId: fila.id,
        canchaAnterior: fila.cancha.nombre,
        canchaNueva: cancha.nombre,
        motivo: pedido.motivo,
        reubicadaEn: pedido.reubicadaEn,
        reubicadaPorId: pedido.reubicadaPorId,
      },
    });
    return {
      codigo,
      titularId: fila.titularId,
      canchaAnterior: fila.cancha.nombre,
      canchaNueva: cancha.nombre,
      reubicadaEn: pedido.reubicadaEn,
      vencidas,
    };
  }

  /** La cancha debe seguir operativa, ser del mismo tipo, tener luz si hace falta y no tener un bloqueo en el turno. */
  private async canchaDeDestino(
    tx: Transaccion,
    fila: Fila,
    { canchaId, necesitaLuz }: PedidoDeReubicacion,
  ) {
    const cancha = await tx.cancha.findUnique({
      where: { id: canchaId },
      select: {
        id: true,
        nombre: true,
        tipo: true,
        estado: true,
        tieneIluminacion: true,
      },
    });
    if (
      !cancha ||
      cancha.estado !== 'OPERATIVA' ||
      cancha.tipo !== fila.cancha.tipo ||
      cancha.id === fila.cancha.id
    )
      throw new ConflictoError(
        'Esa cancha no sirve para esta reserva: debe estar operativa y ser del mismo tipo.',
        {},
      );
    if (necesitaLuz && !cancha.tieneIluminacion)
      throw new ConflictoError(
        `La ${cancha.nombre} no tiene luz y el turno llega a la noche. Elige otra cancha.`,
        {},
      );
    // Un bloqueo liberado deja de contar desde que se liberó.
    const bloqueos = await tx.bloqueoDeCancha.count({
      where: {
        canchaId: cancha.id,
        inicio: { lt: fila.fin },
        OR: [
          { liberadoEn: null, fin: { gt: fila.inicio } },
          { liberadoEn: { gt: fila.inicio } },
        ],
      },
    });
    if (bloqueos > 0)
      throw new ConflictoError(
        `La ${cancha.nombre} tiene un bloqueo de mantenimiento en ese horario. Elige otra cancha.`,
        {},
      );
    return cancha;
  }

  /** Una solicitud espera a la otra antes de volver a leer la reserva. */
  private async bloquear(tx: Transaccion, codigo: string): Promise<Fila> {
    await tx.$queryRaw`SELECT id FROM reserva WHERE codigo = ${codigo} FOR UPDATE`;
    const fila = await tx.reserva.findUnique({
      where: { codigo },
      select: CAMPOS,
    });
    if (!fila) throw new ReservaNoEncontradaError();
    return fila;
  }

  private aReserva({ titular, ...resto }: Fila): ReservaParaReubicar {
    return { ...resto, cliente: nombreDelAutor(this.cifrador, titular) };
  }
}
