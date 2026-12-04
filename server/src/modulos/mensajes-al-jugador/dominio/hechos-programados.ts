import type { TipoDeHecho } from './hecho';

const MINUTO = 60_000;
const HORA = 60 * MINUTO;
// El aviso del plazo sale en sus últimos 5 minutos, y solo si el plazo deja tiempo para leerlo.
const AVISO_DEL_PLAZO = 5 * MINUTO;
const PLAZO_MINIMO_PARA_AVISAR = 10 * MINUTO;
const DIA_ANTES = 24 * HORA;
// Más cerca que esto, el recordatorio de 2 horas ya cubre el del día.
const DIA_ANTES_HASTA = 3 * HORA;
const HORAS_ANTES = 2 * HORA;

export interface ReservaProgramada {
  estado: string;
  canal: 'WEB' | 'RECEPCION';
  creadoEn: Date;
  inicio: Date;
  venceEn: Date | null;
  checkInEn: Date | null;
  ventana: { minutosAntes: number; minutosDespues: number };
}

function delPago(reserva: ReservaProgramada, ahora: Date): TipoDeHecho[] {
  if (
    reserva.estado !== 'PENDIENTE_DE_PAGO' ||
    reserva.canal !== 'WEB' ||
    !reserva.venceEn
  )
    return [];
  const falta = reserva.venceEn.getTime() - ahora.getTime();
  if (falta <= 0) return [];
  const plazo = reserva.venceEn.getTime() - reserva.creadoEn.getTime();
  return falta <= AVISO_DEL_PLAZO && plazo >= PLAZO_MINIMO_PARA_AVISAR
    ? ['TURNO_SEPARADO', 'PLAZO_POR_VENCER']
    : ['TURNO_SEPARADO'];
}

function delTurno(reserva: ReservaProgramada, ahora: Date): TipoDeHecho[] {
  if (reserva.estado !== 'CONFIRMADA') return [];
  const falta = reserva.inicio.getTime() - ahora.getTime();
  const anticipacion = reserva.inicio.getTime() - reserva.creadoEn.getTime();
  const llegada = reserva.ventana.minutosAntes * MINUTO;
  if (falta <= llegada) {
    const llegoTarde = -falta >= reserva.ventana.minutosDespues * MINUTO;
    return reserva.checkInEn || llegoTarde ? [] : ['CHECK_IN'];
  }
  if (falta <= HORAS_ANTES)
    return anticipacion > HORAS_ANTES ? ['RECORDATORIO_HORAS'] : [];
  if (falta > DIA_ANTES_HASTA && falta <= DIA_ANTES && anticipacion > DIA_ANTES)
    return ['RECORDATORIO_DIA'];
  return [];
}

/**
 * Qué avisos tocan a esta hora según el estado y el horario de la reserva: el turno separado y su
 * plazo, el recordatorio del día y de 2 horas antes, y el check-in en su ventana de llegada.
 */
export function hechosProgramados(
  reserva: ReservaProgramada,
  ahora: Date,
): TipoDeHecho[] {
  return [...delPago(reserva, ahora), ...delTurno(reserva, ahora)];
}
