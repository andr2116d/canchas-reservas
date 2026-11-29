import { seccionDeLaReserva } from './seccion-de-la-reserva';

const ahora = new Date('2026-11-28T15:00:00Z');
const despues = new Date('2026-11-28T16:00:00Z');
const antes = new Date('2026-11-28T14:00:00Z');

describe('Sección de la reserva en Mis reservas', () => {
  it.each(['PENDIENTE_DE_VALIDACION', 'CONFIRMADA', 'EN_JUEGO'] as const)(
    'una reserva %s cuyo turno no terminó va en Próximas',
    (estado) => {
      expect(
        seccionDeLaReserva({ estado, venceEn: null, fin: despues }, ahora),
      ).toBe('PROXIMAS');
    },
  );

  it('una pendiente de pago que retiene su turno va en Próximas', () => {
    expect(
      seccionDeLaReserva(
        { estado: 'PENDIENTE_DE_PAGO', venceEn: despues, fin: despues },
        ahora,
      ),
    ).toBe('PROXIMAS');
  });

  it('una pendiente de pago que ya venció va al Historial, aunque aún no se marque expirada', () => {
    expect(
      seccionDeLaReserva(
        { estado: 'PENDIENTE_DE_PAGO', venceEn: ahora, fin: despues },
        ahora,
      ),
    ).toBe('HISTORIAL');
  });

  it('un turno que ya terminó va al Historial aunque recepción no lo haya cerrado', () => {
    expect(
      seccionDeLaReserva(
        { estado: 'CONFIRMADA', venceEn: null, fin: antes },
        ahora,
      ),
    ).toBe('HISTORIAL');
    expect(
      seccionDeLaReserva(
        { estado: 'EN_JUEGO', venceEn: null, fin: ahora },
        ahora,
      ),
    ).toBe('HISTORIAL');
  });

  it.each(['FINALIZADA', 'CANCELADA', 'EXPIRADA', 'AUSENTE'] as const)(
    'una reserva %s va al Historial',
    (estado) => {
      expect(
        seccionDeLaReserva({ estado, venceEn: null, fin: despues }, ahora),
      ).toBe('HISTORIAL');
    },
  );
});
