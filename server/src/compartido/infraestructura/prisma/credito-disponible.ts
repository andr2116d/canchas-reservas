import type { Monto } from '../../dominio/monto.value-object';
import type { Prisma } from '../../../generated/prisma/client';
import { aMonto } from './monto-de-la-base';

/**
 * El crédito a favor del titular: lo habilitado por sus cancelaciones menos lo usado para pagar.
 * Lo usado en una reserva que venció vuelve a estar disponible.
 */
export async function creditoDisponible(
  db: Pick<Prisma.TransactionClient, '$queryRaw'>,
  titularId: number,
): Promise<Monto> {
  const [{ disponible }] = await db.$queryRaw<{ disponible: Prisma.Decimal }[]>`
    SELECT (SELECT COALESCE(SUM(monto), 0) FROM credito_habilitado WHERE titular_id = ${titularId})
      + (SELECT COALESCE(SUM(monto), 0) FROM credito_de_recorte WHERE titular_id = ${titularId})
      - (SELECT COALESCE(SUM(p.monto), 0) FROM pago p JOIN reserva r ON r.id = p.reserva_id
         WHERE r.titular_id = ${titularId} AND p.metodo = 'credito' AND r.estado <> 'expirada')
      AS disponible`;
  return aMonto(disponible);
}
