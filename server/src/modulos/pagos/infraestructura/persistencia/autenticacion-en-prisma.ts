import type { Cifrador } from '../../../../compartido/aplicacion/cifrador.port';
import { ConflictoError } from '../../../../compartido/dominio/dominio.error';
import { ReservaNoEncontradaError } from '../../../../compartido/dominio/reserva-no-encontrada.error';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import type { Prisma } from '../../../../generated/prisma/client';
import type {
  CobroPorAutenticar,
  PedidoSobreLaReserva,
} from '../../aplicacion/cuentas-de-pago.port';
import { pagadorDe } from './apertura-en-prisma';

type Transaccion = Prisma.TransactionClient;

export const SIN_COBRO_POR_VERIFICAR =
  'Este pago ya no espera la verificación de la tarjeta. Revisa tu reserva y vuelve a pagar si hace falta.';

/** Un cobro en curso que espera la verificación del banco y todavía no se volvió a pedir. */
export const ESPERA_AL_BANCO = {
  estado: 'EN_CURSO',
  autenticacionPedidaEn: { not: null },
  autenticacionEnviadaEn: null,
} satisfies Prisma.IntentoDePagoWhereInput;

/** Bloquea la reserva del titular; ajena o inexistente: 404. */
export async function bloquearReservaDelTitular(
  tx: Transaccion,
  { titularId, codigo }: Pick<PedidoSobreLaReserva, 'titularId' | 'codigo'>,
): Promise<number> {
  const [bloqueada] = await tx.$queryRaw<{ id: number }[]>`
    SELECT id FROM reserva WHERE codigo = ${codigo} AND titular_id = ${titularId} FOR UPDATE`;
  if (!bloqueada) throw new ReservaNoEncontradaError();
  return bloqueada.id;
}

/**
 * Marca como reenviado el cobro que espera al banco, con una sola escritura condicionada: dos
 * pedidos a la vez no lo reenvían dos veces. Pasado su plazo, ya no se toma.
 */
export async function tomarCobroPorAutenticar(
  tx: Transaccion,
  cifrador: Pick<Cifrador, 'descifrar'>,
  pedido: PedidoSobreLaReserva & { vigenteDesde: Date },
): Promise<CobroPorAutenticar> {
  const reservaId = await bloquearReservaDelTitular(tx, pedido);
  const [tomado] = await tx.intentoDePago.updateManyAndReturn({
    where: {
      reservaId,
      ...ESPERA_AL_BANCO,
      creadoEn: { gte: pedido.vigenteDesde },
    },
    data: { autenticacionEnviadaEn: pedido.ahora },
    select: { id: true, monto: true },
  });
  if (!tomado) throw new ConflictoError(SIN_COBRO_POR_VERIFICAR, {});
  return {
    intentoId: tomado.id,
    titularId: pedido.titularId,
    monto: aMonto(tomado.monto),
    pagador: await pagadorDe(tx, cifrador, pedido.titularId),
  };
}

/** El cobro que espera al banco de la reserva bloqueada, si lo hay. */
export async function cobroQueEsperaAlBanco(
  tx: Transaccion,
  reservaId: number,
): Promise<number> {
  const intento = await tx.intentoDePago.findFirst({
    where: { reservaId, ...ESPERA_AL_BANCO },
    select: { id: true },
  });
  if (!intento) throw new ConflictoError(SIN_COBRO_POR_VERIFICAR, {});
  return intento.id;
}
