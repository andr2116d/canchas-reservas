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
      turnosLiberados: [],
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
      turnosLiberados: [],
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

  describe('cuando se van antes y liberan turnos sin empezar', () => {
    const H1_INICIO = new Date('2026-12-05T00:00:00Z');
    const H2_INICIO = new Date('2026-12-05T01:00:00Z');
    const H3_INICIO = new Date('2026-12-05T02:00:00Z');
    const H3_FIN = new Date('2026-12-05T03:00:00Z');
    const TRES_TURNOS = [
      { inicio: H1_INICIO, fin: H2_INICIO },
      { inicio: H2_INICIO, fin: H3_INICIO },
      { inicio: H3_INICIO, fin: H3_FIN },
    ];

    it('lista todos los turnos e identifica como liberables solo los que aún no empezaron', () => {
      const revision = revisarCierre(
        unaReservaEnJuego({ fin: H3_FIN, turnos: TRES_TURNOS }),
        ANTES_DEL_FIN,
      );

      expect(revision.turnos).toEqual([
        { inicio: H1_INICIO, fin: H2_INICIO, sinEmpezar: false },
        { inicio: H2_INICIO, fin: H3_INICIO, sinEmpezar: true },
        { inicio: H3_INICIO, fin: H3_FIN, sinEmpezar: true },
      ]);
      expect(revision.turnosPorLiberar).toEqual([
        { inicio: H2_INICIO, fin: H3_INICIO },
        { inicio: H3_INICIO, fin: H3_FIN },
      ]);
    });

    it('al marcar que se fueron antes libera los turnos sin empezar con la hora actual', () => {
      const cierre = decidirCierre(
        unaReservaEnJuego({ fin: H3_FIN, turnos: TRES_TURNOS }),
        ANTES_DEL_FIN,
        { liberarTurnos: true, liberarDesde: H2_INICIO.toISOString() },
      );

      expect(cierre).toEqual({
        finReal: ANTES_DEL_FIN,
        finalizadaEn: ANTES_DEL_FIN,
        turnosLiberados: [
          { inicio: H2_INICIO, fin: H3_INICIO },
          { inicio: H3_INICIO, fin: H3_FIN },
        ],
      });
    });

    it('sin marcar liberación cierra normal sin liberar ningún turno', () => {
      const cierre = decidirCierre(
        unaReservaEnJuego({ fin: H3_FIN, turnos: TRES_TURNOS }),
        ANTES_DEL_FIN,
      );

      expect(cierre.turnosLiberados).toEqual([]);
    });

    it('rechaza liberar si todos los turnos ya empezaron', () => {
      const yaEnElUltimo = new Date('2026-12-05T02:05:00Z');
      expect(() =>
        decidirCierre(
          unaReservaEnJuego({ fin: H3_FIN, turnos: TRES_TURNOS }),
          yaEnElUltimo,
          { liberarTurnos: true },
        ),
      ).toThrow(ConflictoError);
    });

    it('rechaza si mientras se confirmaba empezó el turno que se iba a liberar', () => {
      const pasoLaHora = new Date('2026-12-05T01:01:00Z');
      expect(() =>
        decidirCierre(
          unaReservaEnJuego({ fin: H3_FIN, turnos: TRES_TURNOS }),
          pasoLaHora,
          { liberarTurnos: true, liberarDesde: H2_INICIO.toISOString() },
        ),
      ).toThrow(ConflictoError);
    });

    it('no permite mezclar liberación con una hora real manual ni mandar liberarDesde sin liberar', () => {
      expect(() =>
        decidirCierre(
          unaReservaEnJuego({ fin: H3_FIN, turnos: TRES_TURNOS }),
          ANTES_DEL_FIN,
          { liberarTurnos: true, horaManual: '2026-12-05T00:30:00.000Z' },
        ),
      ).toThrow(ReglaInvalidaError);

      expect(() =>
        decidirCierre(
          unaReservaEnJuego({ fin: H3_FIN, turnos: TRES_TURNOS }),
          ANTES_DEL_FIN,
          { liberarTurnos: false, liberarDesde: H2_INICIO.toISOString() },
        ),
      ).toThrow(ReglaInvalidaError);
    });
  });
});
