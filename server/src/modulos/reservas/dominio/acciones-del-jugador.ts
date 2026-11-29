import type { EstadoDeReserva, ReservaNueva } from './reserva.repository';

/** Lo que el titular puede hacer con su reserva; el client muestra solo las que ya existen. */
export type AccionDelJugador = 'PAGAR_ADELANTO' | 'CANCELAR';

const CON_REGLA_DE_CANCELACION: readonly EstadoDeReserva[] = [
  'PENDIENTE_DE_PAGO',
  'PENDIENTE_DE_VALIDACION',
  'CONFIRMADA',
];

/** La regla de cancelación importa mientras la reserva espera pago, validación o el turno. */
export function rigeSuReglaDeCancelacion(estado: EstadoDeReserva): boolean {
  return CON_REGLA_DE_CANCELACION.includes(estado);
}

/** Se cancela una pendiente de pago o una confirmada, y solo antes de que empiece el turno. */
export function sePuedeCancelar(
  estado: EstadoDeReserva,
  inicio: Date,
  ahora: Date,
): boolean {
  return (
    (estado === 'PENDIENTE_DE_PAGO' || estado === 'CONFIRMADA') &&
    inicio > ahora
  );
}

/** El adelanto se paga en la web solo si la reserva se separó ahí; cancelar, como `sePuedeCancelar`. */
export function accionesDelJugador(
  reserva: {
    estado: EstadoDeReserva;
    canal?: ReservaNueva['canal'];
    inicio: Date;
  },
  ahora: Date,
): AccionDelJugador[] {
  const { estado, canal, inicio } = reserva;
  const pagar = estado === 'PENDIENTE_DE_PAGO' && canal === 'WEB';
  const cancelar = sePuedeCancelar(estado, inicio, ahora);
  return [
    ...(pagar ? (['PAGAR_ADELANTO'] as const) : []),
    ...(cancelar ? (['CANCELAR'] as const) : []),
  ];
}
