import {
  accionesDelJugador,
  rigeSuReglaDeCancelacion,
} from './acciones-del-jugador';

const ahora = new Date('2026-11-28T15:00:00Z');
const manana = new Date('2026-11-29T15:00:00Z');
const antes = new Date('2026-11-28T14:00:00Z');

describe('Acciones del jugador sobre su reserva', () => {
  it('una pendiente de pago separada en la web se paga o se cancela', () => {
    expect(
      accionesDelJugador(
        { estado: 'PENDIENTE_DE_PAGO', canal: 'WEB', inicio: manana },
        ahora,
      ),
    ).toEqual(['PAGAR_ADELANTO', 'CANCELAR']);
  });

  it('una pendiente creada por recepción no se paga en la web', () => {
    expect(
      accionesDelJugador(
        { estado: 'PENDIENTE_DE_PAGO', canal: 'RECEPCION', inicio: manana },
        ahora,
      ),
    ).toEqual(['CANCELAR']);
  });

  it('una confirmada se cancela solo antes de que empiece el turno', () => {
    expect(
      accionesDelJugador(
        { estado: 'CONFIRMADA', canal: 'WEB', inicio: manana },
        ahora,
      ),
    ).toEqual(['CANCELAR']);
    expect(
      accionesDelJugador(
        { estado: 'CONFIRMADA', canal: 'WEB', inicio: antes },
        ahora,
      ),
    ).toEqual([]);
  });

  it.each([
    'PENDIENTE_DE_VALIDACION',
    'EN_JUEGO',
    'EXPIRADA',
    'CANCELADA',
    'AUSENTE',
    'FINALIZADA',
  ] as const)('una reserva %s no ofrece acciones', (estado) => {
    expect(
      accionesDelJugador({ estado, canal: 'WEB', inicio: manana }, ahora),
    ).toEqual([]);
  });

  it('la regla de cancelación rige mientras la reserva espera pago, validación o el turno', () => {
    expect(
      ['PENDIENTE_DE_PAGO', 'PENDIENTE_DE_VALIDACION', 'CONFIRMADA'].every(
        (estado) => rigeSuReglaDeCancelacion(estado as 'CONFIRMADA'),
      ),
    ).toBe(true);
    expect(
      ['EN_JUEGO', 'EXPIRADA', 'CANCELADA', 'AUSENTE', 'FINALIZADA'].some(
        (estado) => rigeSuReglaDeCancelacion(estado as 'CONFIRMADA'),
      ),
    ).toBe(false);
  });
});
