import type { Monto } from '../../../../compartido/dominio/monto.value-object';
import type { Prisma } from '../../../../generated/prisma/client';
import {
  CONCEPTOS_DEL_TURNO,
  pagadoPorElTurno,
} from '../../dominio/cuentas-de-la-reserva';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';

/** Solo los pagos del turno de una reserva: el material se cobra aparte. */
export const PAGOS_DEL_TURNO = {
  where: { concepto: { in: [...CONCEPTOS_DEL_TURNO] } },
  select: { concepto: true, monto: true },
} as const satisfies Prisma.PagoFindManyArgs;

/** Lo pagado por el turno a partir de las filas de `PAGOS_DEL_TURNO`. */
export const pagadoDeLasFilas = (
  pagos: { concepto: string; monto: Prisma.Decimal }[],
): Monto =>
  pagadoPorElTurno(
    pagos.map(({ concepto, monto }) => ({ concepto, monto: aMonto(monto) })),
  );
