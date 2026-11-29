import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { UsosDeAdicional } from '../../aplicacion/usos-de-adicional.port';

/**
 * Un adicional se usó si alguna reserva lo pidió o si se entregó durante un turno.
 * Así se impide eliminarlo del catálogo y solo se permite desactivarlo.
 */
@Injectable()
export class PrismaUsosDeAdicionalAdapter implements UsosDeAdicional {
  constructor(private readonly prisma: PrismaService) {}

  async conUsos(adicionalIds: number[]): Promise<Set<number>> {
    if (adicionalIds.length === 0) return new Set();
    const [pedidos, entregados] = await Promise.all([
      this.prisma.adicionalPedido.findMany({
        where: { adicionalId: { in: adicionalIds } },
        select: { adicionalId: true },
        distinct: ['adicionalId'],
      }),
      this.prisma.materialEntregado.findMany({
        where: { adicionalId: { in: adicionalIds } },
        select: { adicionalId: true },
        distinct: ['adicionalId'],
      }),
    ]);
    return new Set([
      ...pedidos.map((pedido) => pedido.adicionalId),
      ...entregados.map((entrega) => entrega.adicionalId),
    ]);
  }
}
