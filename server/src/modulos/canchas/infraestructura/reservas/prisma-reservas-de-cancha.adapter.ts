import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import {
  RELOJ,
  type Reloj,
} from '../../../../compartido/aplicacion/reloj.port';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type {
  ConsultaDeReservas,
  ReservaAfectada,
  ReservasDeCancha,
} from '../../aplicacion/reservas-de-cancha.port';
import { reservasEnRangos, reservasPorJugar } from './consultas-de-reservas';

/** Las reservas que retienen su turno, vistas desde lo que el módulo de canchas necesita saber. */
@Injectable()
export class PrismaReservasDeCanchaAdapter implements ReservasDeCancha {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
    @Inject(RELOJ) private readonly reloj: Reloj,
  ) {}

  async porJugar(canchaId: number, desde: Date): Promise<ReservaAfectada[]> {
    const reservas = await reservasPorJugar(
      this.prisma,
      this.cifrador,
      canchaId,
      desde,
    );
    return reservas.map(({ inicio, fin, titular }) => ({
      inicio,
      fin,
      titular,
    }));
  }

  enRangos(
    consultas: ConsultaDeReservas[],
  ): Promise<(ReservaAfectada & { canchaId: number })[]> {
    return reservasEnRangos(
      this.prisma,
      this.cifrador,
      consultas,
      this.reloj.ahora(),
    );
  }

  async conReservas(canchaIds: number[]): Promise<Set<number>> {
    const filas = await this.prisma.reserva.findMany({
      where: { canchaId: { in: canchaIds } },
      distinct: ['canchaId'],
      select: { canchaId: true },
    });
    return new Set(filas.map((fila) => fila.canchaId));
  }
}
