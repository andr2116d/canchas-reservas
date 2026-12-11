import { reservasVisibles } from '../../../../compartido/infraestructura/prisma/reservas-visibles';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type {
  ReservaDelTitular,
  ReservasDelTitular,
} from '../../aplicacion/reservas-del-titular.port';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';

// Un jugador tiene pocas por jugar; el tope solo evita una consulta sin límite.
const TOPE_DE_PROXIMAS = 100;

const COLUMNAS = {
  id: true,
  codigo: true,
  estado: true,
  inicio: true,
  fin: true,
  venceEn: true,
  precio: true,
  cancha: { select: { nombre: true, tipo: true, tieneIluminacion: true } },
} as const satisfies Prisma.ReservaSelect;

type FilaDelTitular = Prisma.ReservaGetPayload<{ select: typeof COLUMNAS }>;

/** Lo mismo que `seccionDeLaReserva`: ocupa su turno, no venció sin pago y no terminó. */
function porJugar(ahora: Date): Prisma.ReservaWhereInput {
  return {
    fin: { gt: ahora },
    OR: [
      { estado: { in: ['PENDIENTE_DE_VALIDACION', 'CONFIRMADA', 'EN_JUEGO'] } },
      {
        estado: 'PENDIENTE_DE_PAGO',
        OR: [{ venceEn: null }, { venceEn: { gt: ahora } }],
      },
    ],
  };
}

/** Las reservas de un titular sobre PostgreSQL. */
@Injectable()
export class PrismaReservasDelTitularAdapter implements ReservasDelTitular {
  constructor(private readonly prisma: PrismaService) {}

  async proximas(titularId: number, ahora: Date): Promise<ReservaDelTitular[]> {
    const filas = await this.prisma.reserva.findMany({
      where: {
        AND: [await reservasVisibles(this.prisma, titularId), porJugar(ahora)],
      },
      select: COLUMNAS,
      orderBy: [{ inicio: 'asc' }, { id: 'asc' }],
      take: TOPE_DE_PROXIMAS,
    });
    return filas.map(aReservaDelTitular);
  }

  async historial(
    titularId: number,
    ahora: Date,
    { pagina, porPagina }: { pagina: number; porPagina: number },
  ) {
    const where = {
      ...(await reservasVisibles(this.prisma, titularId)),
      NOT: porJugar(ahora),
    };
    const [filas, total] = await this.prisma.$transaction([
      this.prisma.reserva.findMany({
        where,
        select: COLUMNAS,
        orderBy: [{ inicio: 'desc' }, { id: 'desc' }],
        skip: (pagina - 1) * porPagina,
        take: porPagina,
      }),
      this.prisma.reserva.count({ where }),
    ]);
    return { reservas: filas.map(aReservaDelTitular), total };
  }
}

function aReservaDelTitular(fila: FilaDelTitular): ReservaDelTitular {
  return { ...fila, precio: aMonto(fila.precio) };
}
