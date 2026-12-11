import { Monto } from '../../../compartido/dominio/monto.value-object';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';

/** Lo que el titular elige completar en línea: el adelanto o el precio entero. */
export type ObjetivoDelPago = 'ADELANTO' | 'TOTAL';
export const OBJETIVOS_DEL_PAGO: readonly ObjetivoDelPago[] = [
  'ADELANTO',
  'TOTAL',
];

/** BILLETERA es el QR que se paga desde Yape, Plin u otra app (una orden de la pasarela). */
export type MedioEnLinea = 'TARJETA' | 'YAPE' | 'BILLETERA';
export const MEDIOS_EN_LINEA: readonly MedioEnLinea[] = [
  'TARJETA',
  'YAPE',
  'BILLETERA',
];

export const MAXIMO_DE_COBROS = 3;
export const MAXIMO_DE_COBROS_SIN_QR = 2;
/** Cuántos cobros aprobados admite la reserva: 3 con QR, 2 solo con tarjeta y Yape. */
export const maximoDeCobros = (pagoConQr = true) =>
  pagoConQr ? MAXIMO_DE_COBROS : MAXIMO_DE_COBROS_SIN_QR;

export const QR_NO_DISPONIBLE =
  'El pago con QR no está disponible por ahora. Paga con tarjeta o Yape.';
// Tope que Culqi fija a cada pago con Yape.
export const MAXIMO_POR_COBRO_CON_YAPE = Monto.desdeCentimos(200_000);
// Lo que Culqi admite por pago con billeteras (docs.culqi.com, «Billeteras móviles»).
export const MINIMO_CON_QR = Monto.desdeCentimos(600);
export const MAXIMO_CON_QR = Monto.desdeCentimos(50_000);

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
  pagoConQr?: boolean;
}

/**
 * El QR va al final y completa lo que falta: no se devuelve al QR, así que con él la reserva
 * queda pagada y nunca vence con un pago por QR por devolver.
 */
function validarParteConQr({ monto, falta }: ParteDelPago): void {
  if (monto.centimos !== falta.centimos)
    throw new ValorInvalidoError(
      `El pago con QR va al final y completa lo que falta: S/ ${falta.enSoles()}.`,
    );
  if (
    monto.centimos < MINIMO_CON_QR.centimos ||
    monto.centimos > MAXIMO_CON_QR.centimos
  )
    throw new ValorInvalidoError(
      `Con QR se paga desde S/ ${MINIMO_CON_QR.enSoles()} hasta S/ ${MAXIMO_CON_QR.enSoles()}. Usa tarjeta o Yape para esta parte.`,
    );
}

/** Hasta 3 cobros aprobados con QR (o 2 sin QR) sin pasar de lo que falta; el último lo completa. */
export function validarParte(parte: ParteDelPago): void {
  const { monto, medio, falta, cobrosAprobados, pagoConQr = true } = parte;
  if (!pagoConQr && medio === 'BILLETERA')
    throw new ValorInvalidoError(QR_NO_DISPONIBLE);
  if (falta.centimos === 0)
    throw new ValorInvalidoError('La reserva ya no tiene nada por pagar.');
  const maximo = maximoDeCobros(pagoConQr);
  if (cobrosAprobados >= maximo)
    throw new ValorInvalidoError(
      `Ya se hicieron los ${maximo} pagos permitidos.`,
    );
  if (monto.centimos > falta.centimos)
    throw new ValorInvalidoError(
      `El monto no puede pasar de S/ ${falta.enSoles()}, lo que falta pagar.`,
    );
  if (cobrosAprobados === maximo - 1 && monto.centimos < falta.centimos) {
    const ordinal = maximo === 2 ? 'segundo' : 'tercer';
    throw new ValorInvalidoError(
      `El ${ordinal} pago debe completar lo que falta: S/ ${falta.enSoles()}.`,
    );
  }
  if (medio === 'YAPE' && monto.centimos > MAXIMO_POR_COBRO_CON_YAPE.centimos)
    throw new ValorInvalidoError(
      `Con Yape se paga como máximo S/ ${MAXIMO_POR_COBRO_CON_YAPE.enSoles()} por vez.`,
    );
  if (medio === 'BILLETERA') validarParteConQr(parte);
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
