import type { Cifrador } from '../../../../compartido/aplicacion/cifrador.port';
import {
  COLUMNAS_DEL_AUTOR,
  nombreDelAutor,
} from '../../../../compartido/infraestructura/cifrado/nombre-del-autor';
import { reservasQueRetienen } from '../../../../compartido/infraestructura/prisma/reservas-que-retienen';
import type { Prisma } from '../../../../generated/prisma/client';
import type { ConsultaDeReservas } from '../../aplicacion/reservas-de-cancha.port';
import type { ReservaQueImpide } from '../../dominio/reservas-que-impiden.error';

/** Prisma o una transacción abierta: así la consulta también ve lo último dentro de una escritura. */
type Cliente = Pick<Prisma.TransactionClient, 'reserva'>;

const CON_TITULAR = {
  titular: { select: COLUMNAS_DEL_AUTOR },
} as const satisfies Prisma.ReservaInclude;

type FilaDeReserva = Prisma.ReservaGetPayload<{ include: typeof CON_TITULAR }>;

const aQueImpide = (cifrador: Cifrador) => (fila: FilaDeReserva) => ({
  canchaId: fila.canchaId,
  inicio: fila.inicio,
  fin: fila.fin,
  titular: nombreDelAutor(cifrador, fila.titular),
  codigo: fila.codigo,
  titularId: fila.titularId,
});

/** Reservas que retienen su turno y aún no terminan (en juego o por empezar), la más próxima primero. */
export async function reservasPorJugar(
  cliente: Cliente,
  cifrador: Cifrador,
  canchaId: number,
  desde: Date,
): Promise<ReservaQueImpide[]> {
  const filas = await cliente.reserva.findMany({
    where: { canchaId, fin: { gt: desde }, ...reservasQueRetienen(desde) },
    orderBy: { inicio: 'asc' },
    include: CON_TITULAR,
  });
  return filas.map(aQueImpide(cifrador));
}

/** Reservas que retienen su turno y se cruzan con alguno de los rangos de cada cancha. */
export async function reservasEnRangos(
  cliente: Cliente,
  cifrador: Cifrador,
  consultas: ConsultaDeReservas[],
  ahora: Date,
): Promise<ReservaQueImpide[]> {
  if (consultas.length === 0) return [];
  const filas = await cliente.reserva.findMany({
    where: {
      AND: [
        reservasQueRetienen(ahora),
        {
          OR: consultas.map(({ canchaId, inicio, fin }) => ({
            canchaId,
            inicio: { lt: fin },
            fin: { gt: inicio },
          })),
        },
      ],
    },
    orderBy: [{ inicio: 'asc' }, { canchaId: 'asc' }],
    include: CON_TITULAR,
  });
  return filas.map(aQueImpide(cifrador));
}
