import { Injectable } from '@nestjs/common';
import { ConflictoError } from '../../../../compartido/dominio/dominio.error';
import { Monto } from '../../../../compartido/dominio/monto.value-object';
import { indiceUnicoViolado } from '../../../../compartido/infraestructura/prisma/indice-unico-violado';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { PagosDeReservas } from '../../aplicacion/pagos-de-reservas.port';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import { PAGOS_DEL_TURNO } from './pagos-del-turno';

@Injectable()
export class PrismaPagosDeReservasAdapter implements PagosDeReservas {
  constructor(private readonly prisma: PrismaService) {}

  async pagadoPor(reservaIds: number[]): Promise<Map<number, Monto>> {
    if (reservaIds.length === 0) return new Map();
    const [pagos, recortes] = await Promise.all([
      this.prisma.pago.groupBy({
        by: ['reservaId'],
        where: { reservaId: { in: reservaIds }, ...PAGOS_DEL_TURNO.where },
        _sum: { monto: true },
      }),
      this.prisma.recorteDeReserva.groupBy({
        by: ['reservaId'],
        where: { reservaId: { in: reservaIds } },
        _sum: {
          retenido: true,
          devolucionEnDinero: true,
          devolucionEnCredito: true,
          devolucionPorLaPasarela: true,
          devolucionAlCredito: true,
        },
      }),
    ]);
    const descuentos = new Map(
      recortes.map(({ reservaId, _sum }) => [
        reservaId,
        (_sum.retenido ? aMonto(_sum.retenido).centimos : 0) +
          (_sum.devolucionEnDinero ? aMonto(_sum.devolucionEnDinero).centimos : 0) +
          (_sum.devolucionEnCredito ? aMonto(_sum.devolucionEnCredito).centimos : 0) +
          (_sum.devolucionPorLaPasarela
            ? aMonto(_sum.devolucionPorLaPasarela).centimos
            : 0) +
          (_sum.devolucionAlCredito ? aMonto(_sum.devolucionAlCredito).centimos : 0),
      ]),
    );
    return new Map(
      pagos.flatMap(({ reservaId, _sum }) => {
        if (!_sum.monto) return [];
        const aplicable = Math.max(
          aMonto(_sum.monto).centimos - (descuentos.get(reservaId) ?? 0),
          0,
        );
        return [[reservaId, Monto.desdeCentimos(aplicable)]];
      }),
    );
  }
}

/** Consulta el código después del rollback para traducir la restricción de unicidad. */
export async function rechazarOperacionRepetida(
  prisma: PrismaService,
  error: unknown,
  numeroOperacion: string | null,
): Promise<never> {
  if (
    numeroOperacion &&
    indiceUnicoViolado(error) === 'pago_numero_operacion_key'
  ) {
    const pago = await prisma.pago.findUnique({
      where: { numeroOperacion },
      select: { reserva: { select: { codigo: true } } },
    });
    const mensaje = pago
      ? `El número de operación ya se usó en la reserva ${pago.reserva.codigo}.`
      : 'El número de operación ya se usó.';
    throw new ConflictoError(mensaje, { numeroOperacion: mensaje });
  }
  throw error;
}
