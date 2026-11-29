import { Monto } from '../../../../compartido/dominio/monto.value-object';
import type { Prisma } from '../../../../generated/prisma/client';

/**
 * Un monto `numeric` de la base, como objeto de valor. Ya se validó al guardarse, así que se
 * reconstruye en céntimos: también los que valen cero, como un cargo sin pérdidas.
 */
export const aMonto = (decimal: Prisma.Decimal) =>
  Monto.desdeCentimos(decimal.times(100).toDecimalPlaces(0).toNumber());
