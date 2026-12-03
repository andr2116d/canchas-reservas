import { Monto } from '../../../compartido/dominio/monto.value-object';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';

/** Lo que el titular elige completar en línea: el adelanto o el precio entero. */
export type ObjetivoDelPago = 'ADELANTO' | 'TOTAL';
export const OBJETIVOS_DEL_PAGO: readonly ObjetivoDelPago[] = [
  'ADELANTO',
  'TOTAL',
];

export type MedioEnLinea = 'TARJETA' | 'YAPE';
export const MEDIOS_EN_LINEA: readonly MedioEnLinea[] = ['TARJETA', 'YAPE'];

export const MAXIMO_DE_COBROS = 3;
// Tope que Culqi fija a cada pago con Yape.
export const MAXIMO_POR_COBRO_CON_YAPE = Monto.desdeCentimos(200_000);

export interface MontosDeLaReserva {
  precio: Monto;
  adelanto: Monto;
}

const restar = (a: Monto, b: Monto) =>
  Monto.desdeCentimos(Math.max(a.centimos - b.centimos, 0));

const menor = (a: Monto, b: Monto) => (a.centimos <= b.centimos ? a : b);

/** Lo que falta para completar lo elegido. */
export function porPagar(
  objetivo: ObjetivoDelPago,
  reserva: MontosDeLaReserva,
  pagado: Monto,
): Monto {
  const meta = objetivo === 'TOTAL' ? reserva.precio : reserva.adelanto;
  return restar(meta, pagado);
}

/** El crédito cubre como máximo lo que falta del adelanto. */
export function creditoAplicable(
  credito: Monto,
  reserva: MontosDeLaReserva,
  pagado: Monto,
): Monto {
  return menor(credito, restar(reserva.adelanto, pagado));
}

export interface ParteDelPago {
  monto: Monto;
  medio: MedioEnLinea;
  falta: Monto;
  cobrosAprobados: number;
}

/** Hasta 3 cobros aprobados sin pasar de lo que falta; el tercero lo completa. */
export function validarParte(parte: ParteDelPago): void {
  const { monto, medio, falta, cobrosAprobados } = parte;
  if (falta.centimos === 0)
    throw new ValorInvalidoError('La reserva ya no tiene nada por pagar.');
  if (cobrosAprobados >= MAXIMO_DE_COBROS)
    throw new ValorInvalidoError(
      `Ya se hicieron los ${MAXIMO_DE_COBROS} pagos permitidos.`,
    );
  if (monto.centimos > falta.centimos)
    throw new ValorInvalidoError(
      `El monto no puede pasar de S/ ${falta.enSoles()}, lo que falta pagar.`,
    );
  if (
    cobrosAprobados === MAXIMO_DE_COBROS - 1 &&
    monto.centimos < falta.centimos
  )
    throw new ValorInvalidoError(
      `El tercer pago debe completar lo que falta: S/ ${falta.enSoles()}.`,
    );
  if (medio === 'YAPE' && monto.centimos > MAXIMO_POR_COBRO_CON_YAPE.centimos)
    throw new ValorInvalidoError(
      `Con Yape se paga como máximo S/ ${MAXIMO_POR_COBRO_CON_YAPE.enSoles()} por vez.`,
    );
}

/** Reparte una parte entre lo que falta del adelanto y el saldo. */
export function conceptosDeLaParte(
  monto: Monto,
  reserva: MontosDeLaReserva,
  pagado: Monto,
): { concepto: 'ADELANTO' | 'SALDO'; monto: Monto }[] {
  const alAdelanto = menor(monto, restar(reserva.adelanto, pagado));
  const alSaldo = restar(monto, alAdelanto);
  return [
    { concepto: 'ADELANTO' as const, monto: alAdelanto },
    { concepto: 'SALDO' as const, monto: alSaldo },
  ].filter(({ monto: parte }) => parte.centimos > 0);
}

/**
 * Se confirma al completar lo elegido. Si el plazo venció, basta con el adelanto cubierto;
 * sin él, la reserva expira.
 */
export function estadoTrasElPago(situacion: {
  objetivo: ObjetivoDelPago;
  reserva: MontosDeLaReserva;
  pagado: Monto;
  vencida: boolean;
}): 'CONFIRMADA' | 'PENDIENTE_DE_PAGO' | 'EXPIRADA' {
  const { objetivo, reserva, pagado, vencida } = situacion;
  if (porPagar(objetivo, reserva, pagado).centimos === 0) return 'CONFIRMADA';
  if (!vencida) return 'PENDIENTE_DE_PAGO';
  return porPagar('ADELANTO', reserva, pagado).centimos === 0
    ? 'CONFIRMADA'
    : 'EXPIRADA';
}
