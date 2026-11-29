import {
  ConflictoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  decidirCierre,
  type ReservaParaFinalizar,
  revisarCierre,
} from './finalizacion-del-turno';

const CHECK_IN = new Date('2026-12-05T00:05:00Z');
const FIN = new Date('2026-12-05T01:00:00Z');
const ANTES_DEL_FIN = new Date('2026-12-05T00:40:00Z');
const DESPUES_DEL_FIN = new Date('2026-12-05T01:20:00Z');

function unaReservaEnJuego(
  cambios: Partial<ReservaParaFinalizar> = {},
): ReservaParaFinalizar {
  return {
    codigo: '7K3Q9X',
    estado: 'EN_JUEGO',
    venceEn: null,
    checkInEn: CHECK_IN,
    fin: FIN,
    saldo: Monto.desdeCentimos(0),
    materialSinDevolver: false,
    cargoAceptadoPorCobrar: null,
    ...cambios,
  };
}

describe('Finalización del turno', () => {
  it.each([
    [
      'CONFIRMADA',
      'La reserva está confirmada. Solo se puede finalizar una reserva en juego.',
    ],
    ['FINALIZADA', 'La reserva ya se finalizó.'],
  ] as const)('solo finaliza una reserva en juego: %s', (estado, mensaje) => {
    const reserva = unaReservaEnJuego({ estado });

    expect(() => revisarCierre(reserva, ANTES_DEL_FIN)).toThrow(
      new ConflictoError(mensaje, {}),
    );
  });

  it('antes de cerrar dice qué falta y cuánto, en soles', () => {
    const reserva = unaReservaEnJuego({
      saldo: Monto.crear('30'),
      materialSinDevolver: true,
      cargoAceptadoPorCobrar: Monto.crear('45'),
    });

    expect(revisarCierre(reserva, ANTES_DEL_FIN).faltantes).toEqual({
      saldo: 'Falta cobrar S/ 30.00 por el turno.',
      devolucion: 'Falta registrar la devolución del material entregado.',
      cargo: 'Falta cobrar S/ 45.00 por material perdido o roto.',
    });
    expect(() => decidirCierre(reserva, ANTES_DEL_FIN)).toThrow(ConflictoError);
  });

  it('cierra antes de la hora programada con la hora de la confirmación', () => {
    expect(decidirCierre(unaReservaEnJuego(), ANTES_DEL_FIN)).toEqual({
      finReal: ANTES_DEL_FIN,
      finalizadaEn: ANTES_DEL_FIN,
    });
    expect(
      revisarCierre(unaReservaEnJuego(), ANTES_DEL_FIN).puedeEditarHora,
    ).toBe(false);
  });

  it('después del fin acepta la hora real entre el check-in y ahora', () => {
    const terminaron = '2026-12-05T01:02:00.000Z';

    expect(
      decidirCierre(unaReservaEnJuego(), DESPUES_DEL_FIN, terminaron),
    ).toEqual({
      finReal: new Date(terminaron),
      finalizadaEn: DESPUES_DEL_FIN,
    });
  });

  it.each([
    ['antes del check-in', '2026-12-05T00:00:00.000Z'],
    ['después de ahora', '2026-12-05T01:30:00.000Z'],
    ['que no es una fecha', 'mañana'],
  ])('rechaza una hora real %s', (_caso, hora) => {
    expect(() =>
      decidirCierre(unaReservaEnJuego(), DESPUES_DEL_FIN, hora),
    ).toThrow(
      new ReglaInvalidaError({
        finReal:
          'La hora real debe estar entre el check-in y el momento actual.',
      }),
    );
  });

  it('no deja indicar la hora real antes del fin programado', () => {
    expect(() =>
      decidirCierre(
        unaReservaEnJuego(),
        ANTES_DEL_FIN,
        '2026-12-05T00:30:00.000Z',
      ),
    ).toThrow(
      new ReglaInvalidaError({
        finReal:
          'La hora real solo se puede indicar después del fin programado y con un check-in registrado.',
      }),
    );
  });
});
