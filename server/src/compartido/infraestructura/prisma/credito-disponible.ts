import type { Monto } from '../../dominio/monto.value-object';
import type { Prisma } from '../../../generated/prisma/client';
import { aMonto } from './monto-de-la-base';

/**
 * El crédito a favor del titular: lo habilitado por sus cancelaciones menos lo usado para pagar.
 * Lo usado en una reserva que venció, y lo que una cancelación o un recorte devolvió al crédito,
 * vuelve a estar disponible.
 */
export async function creditoDisponible(
  db: Pick<Prisma.TransactionClient, '$queryRaw'>,
  titularId: number,
): Promise<Monto> {
  const [{ disponible }] = await db.$queryRaw<{ disponible: Prisma.Decimal }[]>`
    SELECT (SELECT COALESCE(SUM(monto), 0) FROM credito_habilitado WHERE titular_id = ${titularId})
      + (SELECT COALESCE(SUM(monto), 0) FROM credito_de_recorte WHERE titular_id = ${titularId})
      + (SELECT COALESCE(SUM(c.devolucion_al_credito), 0) FROM cancelacion_de_reserva c
         JOIN reserva r ON r.id = c.reserva_id WHERE r.titular_id = ${titularId})
      + (SELECT COALESCE(SUM(x.devolucion_al_credito), 0) FROM recorte_de_reserva x
         JOIN reserva r ON r.id = x.reserva_id WHERE r.titular_id = ${titularId})
      + (SELECT COALESCE(SUM(a.devolucion_al_credito), 0) FROM ausencia_de_reserva a
         JOIN reserva r ON r.id = a.reserva_id WHERE r.titular_id = ${titularId} AND a.corregida_en IS NULL)
      - (SELECT COALESCE(SUM(p.monto), 0) FROM pago p JOIN reserva r ON r.id = p.reserva_id
         WHERE r.titular_id = ${titularId} AND p.metodo = 'credito' AND r.estado <> 'expirada')
      AS disponible`;
  return aMonto(disponible);
}
