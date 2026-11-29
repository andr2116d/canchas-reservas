import { Injectable } from '@nestjs/common';
import { Monto } from '../../../../compartido/dominio/monto.value-object';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type {
  RegistroDeFinalizacion,
  ReservaParaFinalizar,
} from '../../aplicacion/finalizar-turno.use-case';
import { ReservaNoEncontradaError } from '../../dominio/reserva-no-encontrada.error';
import { aMonto } from './monto-de-la-base';

const CAMPOS = {
  id: true,
  codigo: true,
  estado: true,
  venceEn: true,
  checkInEn: true,
  fin: true,
  precio: true,
  pagos: {
    where: { concepto: { in: ['ADELANTO', 'SALDO'] } },
    select: { monto: true },
  },
  devolucionDeMaterial: {
    select: { total: true, estadoDelCargo: true, decisionDelCargo: true },
  },
  _count: { select: { materialesEntregados: true } },
} satisfies Prisma.ReservaSelect;

function aReserva(
  fila: Prisma.ReservaGetPayload<{ select: typeof CAMPOS }>,
): ReservaParaFinalizar {
  const {
    id: _id,
    precio,
    pagos,
    devolucionDeMaterial,
    _count,
    ...reserva
  } = fila;
  const pagado = pagos.reduce(
    (suma, pago) => suma + aMonto(pago.monto).centimos,
    0,
  );
  return {
    ...reserva,
    saldo: Monto.desdeCentimos(Math.max(0, aMonto(precio).centimos - pagado)),
    materialSinDevolver:
      _count.materialesEntregados > 0 && !devolucionDeMaterial,
    cargo: devolucionDeMaterial && {
      ...devolucionDeMaterial,
      total: devolucionDeMaterial.total.toFixed(2),
    },
  };
}

@Injectable()
export class PrismaFinalizacionDeReservaAdapter implements RegistroDeFinalizacion {
  constructor(private readonly prisma: PrismaService) {}

  async buscar(codigo: string) {
    const fila = await this.prisma.reserva.findUnique({
      where: { codigo },
      select: CAMPOS,
    });
    return fila ? aReserva(fila) : undefined;
  }

  registrar(
    codigo: string,
    autor: number,
    preparar: Parameters<RegistroDeFinalizacion['registrar']>[2],
  ) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM reserva WHERE codigo = ${codigo} FOR UPDATE`;
      const fila = await tx.reserva.findUnique({
        where: { codigo },
        select: CAMPOS,
      });
      if (!fila) throw new ReservaNoEncontradaError();
      const cierre = preparar(aReserva(fila));
      await tx.reserva.update({
        where: { id: fila.id, estado: 'EN_JUEGO' },
        data: { ...cierre, estado: 'FINALIZADA', finalizadaPorId: autor },
      });
      return cierre;
    });
  }
}
