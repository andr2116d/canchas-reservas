import { Monto } from '../../../../compartido/dominio/monto.value-object';
import type { Prisma } from '../../../../generated/prisma/client';
import {
  CONCEPTOS_DEL_TURNO,
  pagadoPorElTurno,
} from '../../dominio/cuentas-de-la-reserva';
import type { PagoDelTurno } from '../../dominio/devolucion-a-sus-medios';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';

/** Solo los pagos del turno de una reserva: el material se cobra aparte. */
export const PAGOS_DEL_TURNO = {
  where: { concepto: { in: [...CONCEPTOS_DEL_TURNO] } },
  select: { concepto: true, monto: true },
} as const satisfies Prisma.PagoFindManyArgs;

/** Lo retenido y devuelto en recortes previos de la reserva. */
export const RECORTES_DE_LA_RESERVA = {
  select: {
    retenido: true,
    devolucionEnDinero: true,
    devolucionEnCredito: true,
    devolucionPorLaPasarela: true,
    devolucionAlCredito: true,
  },
} as const satisfies Prisma.RecorteDeReservaFindManyArgs;

export interface FilaDeRecorte {
  retenido: Prisma.Decimal;
  devolucionEnDinero: Prisma.Decimal;
  devolucionEnCredito: Prisma.Decimal;
  devolucionPorLaPasarela: Prisma.Decimal;
  devolucionAlCredito: Prisma.Decimal;
}

/** Lo pagado por el turno a partir de las filas de `PAGOS_DEL_TURNO`. */
export const pagadoDeLasFilas = (
  pagos: { concepto: string; monto: Prisma.Decimal }[],
): Monto =>
  pagadoPorElTurno(
    pagos.map(({ concepto, monto }) => ({ concepto, monto: aMonto(monto) })),
  );

/** Lo retenido más lo ya devuelto en recortes anteriores, en céntimos. */
export function descuentoDeRecortes(recortes: FilaDeRecorte[]): {
  retenido: number;
  devuelto: number;
} {
  return recortes.reduce(
    (acc, fila) => ({
      retenido: acc.retenido + aMonto(fila.retenido).centimos,
      devuelto:
        acc.devuelto +
        aMonto(fila.devolucionEnDinero).centimos +
        aMonto(fila.devolucionEnCredito).centimos +
        aMonto(fila.devolucionPorLaPasarela).centimos +
        aMonto(fila.devolucionAlCredito).centimos,
    }),
    { retenido: 0, devuelto: 0 },
  );
}

/** Lo pagado que sigue disponible para los turnos vigentes de la reserva. */
export function pagadoAplicableDeLasFilas(
  pagos: { concepto: string; monto: Prisma.Decimal }[],
  recortes: FilaDeRecorte[],
): Monto {
  const bruto = pagadoDeLasFilas(pagos).centimos;
  const { retenido, devuelto } = descuentoDeRecortes(recortes);
  return Monto.desdeCentimos(Math.max(bruto - devuelto - retenido, 0));
}

/** Lo que recortes previos ya devolvieron al crédito, en céntimos. */
export const devueltoAlCreditoEnRecortes = (recortes: FilaDeRecorte[]) =>
  recortes.reduce((suma, fila) => suma + aMonto(fila.devolucionAlCredito).centimos, 0);

/**
 * Descuenta de los pagos en línea lo que ya se mandó devolver a la pasarela en recortes previos,
 * y de los pagos con crédito lo que ya volvió al crédito (desde el último), para que un recorte
 * siguiente o una cancelación nunca devuelvan más de lo pagado por cada medio.
 */
export function pagosDisponiblesParaPasarela(
  pagos: {
    metodo: PagoDelTurno['medio'];
    monto: Prisma.Decimal;
    intentoDePagoId: number | null;
    intentoDePago?: { devoluciones: { monto: Prisma.Decimal }[] } | null;
  }[],
  devueltoAlCredito = 0,
): PagoDelTurno[] {
  return sinLoDevueltoAlCredito(enLineaSinLoDevuelto(pagos), devueltoAlCredito);
}

function sinLoDevueltoAlCredito(pagos: PagoDelTurno[], devuelto: number): PagoDelTurno[] {
  let falta = devuelto;
  return [...pagos]
    .reverse()
    .flatMap((pago) => {
      if (pago.medio !== 'CREDITO' || falta === 0) return [pago];
      const descontado = Math.min(falta, pago.monto.centimos);
      falta -= descontado;
      const libre = pago.monto.centimos - descontado;
      return libre > 0 ? [{ ...pago, monto: Monto.desdeCentimos(libre) }] : [];
    })
    .reverse();
}

function enLineaSinLoDevuelto(
  pagos: Parameters<typeof pagosDisponiblesParaPasarela>[0],
): PagoDelTurno[] {
  const devueltoPorIntento = new Map<number, number>();
  for (const pago of pagos) {
    if (pago.intentoDePagoId === null || devueltoPorIntento.has(pago.intentoDePagoId))
      continue;
    const suma = (pago.intentoDePago?.devoluciones ?? []).reduce(
      (acc, d) => acc + aMonto(d.monto).centimos,
      0,
    );
    devueltoPorIntento.set(pago.intentoDePagoId, suma);
  }
  return pagos.flatMap(({ metodo, monto, intentoDePagoId }): PagoDelTurno[] => {
    const centimos = aMonto(monto).centimos;
    if (intentoDePagoId === null) {
      return [{ intentoId: null, medio: metodo, monto: Monto.desdeCentimos(centimos) }];
    }
    const yaDevuelto = devueltoPorIntento.get(intentoDePagoId) ?? 0;
    const descontado = Math.min(centimos, yaDevuelto);
    devueltoPorIntento.set(intentoDePagoId, yaDevuelto - descontado);
    const libre = centimos - descontado;
    return libre > 0
      ? [{ intentoId: intentoDePagoId, medio: metodo, monto: Monto.desdeCentimos(libre) }]
      : [];
  });
}
