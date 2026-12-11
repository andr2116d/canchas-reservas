import type { Prisma } from '../../../../generated/prisma/client';
import { LimiteDePendientesError } from '../../dominio/limite-de-pendientes.error';
import type { LimitesDePendientes, ReservaExpirada, ReservaNueva } from '../../dominio/reserva.repository';
import { TurnosPendientesError } from '../../dominio/turnos-pendientes.error';
import { esperarTurnoEnLaCancha } from './candado-de-la-cancha';
import { exigirCanchaComoSeEligio } from './cancha-de-la-reserva';
import { vencerPendientes } from './vencer-pendientes';

  /**
   * Con la cuenta bloqueada, expira las pendientes vencidas que estorban (las del titular y
   * las que chocan con el turno), cuenta las pendientes vigentes, guarda y devuelve las expiradas.
   */
export async function crearReservaEn(
    tx: Prisma.TransactionClient,
    reserva: ReservaNueva,
    limites: LimitesDePendientes,
  ): Promise<ReservaExpirada[]> {
    const { titularId, canchaId, inicio, fin, creadaEn } = reserva;
    await tx.$queryRaw`SELECT id FROM usuario WHERE id = ${titularId} FOR UPDATE`;
    await esperarTurnoEnLaCancha(tx, canchaId);
    await exigirCanchaComoSeEligio(tx, reserva);
    const expiradas = await vencerPendientes(
      tx,
      {
        OR: [
          { titularId },
          { canchaId, inicio: { lt: fin }, fin: { gt: inicio } },
        ],
      },
      creadaEn,
    );
    if (!reserva.cobro) await exigirLimites(tx, reserva, limites);
    // La ventana que rige es la última agregada, igual que la que muestra administración.
    const ventana = await tx.ventanaDeLlegada.findFirst({
      where: { guardadoEn: { lte: creadaEn } },
      orderBy: { id: 'desc' },
      select: { id: true },
    });
    await tx.reserva.create({
      data: { ...aFila(reserva), ventanaDeLlegadaId: ventana?.id },
    });
    return expiradas;
  }

/**
 * Lo que la cuenta ya tiene esperando pago, contado con la cuenta bloqueada: no más reservas que
 * el máximo y, desde la web, no más turnos que el tope sumando todas.
 */
async function exigirLimites(
  tx: Prisma.TransactionClient,
  { titularId, turnos }: ReservaNueva,
  limites: LimitesDePendientes,
) {
  const pendiente = { titularId, estado: 'PENDIENTE_DE_PAGO' } as const;
  const reservas = await tx.reserva.count({ where: pendiente });
  if (reservas >= limites.reservas)
    throw new LimiteDePendientesError(limites.reservas);
  if (limites.turnos === undefined) return;
  const enEspera = await tx.turnoDeReserva.count({
    where: { reserva: pendiente },
  });
  if (enEspera + turnos.length > limites.turnos)
    throw new TurnosPendientesError(limites.turnos, enEspera);
}

function aFila({
  adicionalIds,
  canchaElegida: _comoSeEligio,
  precio,
  adelanto,
  creadaEn,
  cobro,
  turnos,
  ...resto
}: ReservaNueva): Prisma.ReservaUncheckedCreateInput {
  return {
    ...resto,
    estado: cobro ? 'CONFIRMADA' : 'PENDIENTE_DE_PAGO',
    precio: precio.enSoles(),
    adelanto: adelanto.enSoles(),
    creadoEn: creadaEn,
    pagos: cobro
      ? {
          create: {
            concepto: 'ADELANTO',
            monto: cobro.monto.enSoles(),
            redondeo: cobro.redondeo.enSoles(),
            metodo: cobro.metodo,
            numeroOperacion: cobro.numeroOperacion,
            registradoPorId: resto.creadaPorId,
            registradoEn: creadaEn,
          },
        }
      : undefined,
    adicionalesPedidos: {
      create: adicionalIds.map((adicionalId) => ({ adicionalId })),
    },
    turnos: {
      create: turnos.map((turno) => ({
        inicio: turno.inicio,
        fin: turno.fin,
        precio: turno.precio.enSoles(),
        adelanto: turno.adelanto.enSoles(),
      })),
    },
  };
}
