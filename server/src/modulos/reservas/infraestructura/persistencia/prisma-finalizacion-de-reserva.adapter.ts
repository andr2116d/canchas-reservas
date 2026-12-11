import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type { RegistroDeFinalizacion } from '../../aplicacion/registro-de-finalizacion.port';
import { saldoDeLaReserva } from '../../dominio/cuentas-de-la-reserva';
import type {
  Cierre,
  ReservaParaFinalizar,
} from '../../dominio/finalizacion-del-turno';
import { ReservaNoEncontradaError } from '../../../../compartido/dominio/reserva-no-encontrada.error';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import {
  pagadoAplicableDeLasFilas,
  PAGOS_DEL_TURNO,
  RECORTES_DE_LA_RESERVA,
} from './pagos-del-turno';

const CAMPOS = {
  id: true,
  codigo: true,
  estado: true,
  venceEn: true,
  checkInEn: true,
  fin: true,
  precio: true,
  turnos: { select: { inicio: true, fin: true }, orderBy: { inicio: 'asc' } },
  pagos: PAGOS_DEL_TURNO,
  recortes: RECORTES_DE_LA_RESERVA,
  devolucionDeMaterial: {
    select: { total: true, estadoDelCargo: true, decisionDelCargo: true },
  },
  _count: { select: { materialesEntregados: true } },
} satisfies Prisma.ReservaSelect;

type Fila = Prisma.ReservaGetPayload<{ select: typeof CAMPOS }>;

function aReserva(fila: Fila): ReservaParaFinalizar {
  const { devolucionDeMaterial: devolucion } = fila;
  const cargoAceptado =
    devolucion?.estadoDelCargo === 'PENDIENTE' &&
    devolucion.decisionDelCargo === 'ACEPTADO';
  return {
    codigo: fila.codigo,
    estado: fila.estado,
    venceEn: fila.venceEn,
    checkInEn: fila.checkInEn,
    fin: fila.fin,
    turnos: fila.turnos,
    saldo: saldoDeLaReserva(
      aMonto(fila.precio),
      pagadoAplicableDeLasFilas(fila.pagos, fila.recortes),
    ),
    materialSinDevolver: fila._count.materialesEntregados > 0 && !devolucion,
    cargoAceptadoPorCobrar: cargoAceptado ? aMonto(devolucion.total) : null,
  };
}

/** Cierra el turno en una transacción, con la reserva bloqueada: dos cierres a la vez dejan uno. */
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
    decidir: (reserva: ReservaParaFinalizar) => Cierre,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM reserva WHERE codigo = ${codigo} FOR UPDATE`;
      const fila = await tx.reserva.findUnique({
        where: { codigo },
        select: CAMPOS,
      });
      if (!fila) throw new ReservaNoEncontradaError();
      const cierre = decidir(aReserva(fila));
      await tx.reserva.update({
        where: { id: fila.id, estado: 'EN_JUEGO' },
        data: {
          finReal: cierre.finReal,
          finalizadaEn: cierre.finalizadaEn,
          estado: 'FINALIZADA',
          finalizadaPorId: autor,
        },
      });
      if (cierre.turnosLiberados.length > 0) {
        await tx.turnoDeReserva.updateMany({
          where: {
            reservaId: fila.id,
            inicio: { in: cierre.turnosLiberados.map((turno) => turno.inicio) },
          },
          data: { liberadoEn: cierre.finalizadaEn },
        });
      }
      return cierre;
    });
  }
}
