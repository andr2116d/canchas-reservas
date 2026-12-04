import {
  hechosProgramados,
  type ReservaProgramada,
} from './hechos-programados';

const MINUTO = 60_000;
const HORA = 60 * MINUTO;
const AHORA = new Date('2026-12-05T15:00:00Z');
const en = (ms: number) => new Date(AHORA.getTime() + ms);

const unaReserva = (
  cambios: Partial<ReservaProgramada> = {},
): ReservaProgramada => ({
  estado: 'CONFIRMADA',
  canal: 'WEB',
  creadoEn: en(-3 * 24 * HORA),
  inicio: en(5 * 24 * HORA),
  venceEn: null,
  checkInEn: null,
  ventana: { minutosAntes: 30, minutosDespues: 15 },
  ...cambios,
});

describe('Hechos programados de una reserva', () => {
  it('una reserva web por pagar avisa que se separó mientras no vence', () => {
    const porPagar = unaReserva({
      estado: 'PENDIENTE_DE_PAGO',
      creadoEn: AHORA,
      venceEn: en(15 * MINUTO),
    });

    expect(hechosProgramados(porPagar, AHORA)).toEqual(['TURNO_SEPARADO']);
    expect(
      hechosProgramados({ ...porPagar, canal: 'RECEPCION' }, AHORA),
    ).toEqual([]);
    expect(hechosProgramados({ ...porPagar, venceEn: AHORA }, AHORA)).toEqual(
      [],
    );
  });

  it('avisa el plazo por vencer en sus últimos 5 minutos, si el plazo es de 10 minutos o más', () => {
    const porPagar = unaReserva({
      estado: 'PENDIENTE_DE_PAGO',
      creadoEn: en(-10 * MINUTO),
      venceEn: en(5 * MINUTO),
    });

    expect(hechosProgramados(porPagar, AHORA)).toContain('PLAZO_POR_VENCER');
    expect(
      hechosProgramados({ ...porPagar, venceEn: en(6 * MINUTO) }, AHORA),
    ).not.toContain('PLAZO_POR_VENCER');
    expect(
      hechosProgramados({ ...porPagar, creadoEn: en(-4 * MINUTO) }, AHORA),
    ).not.toContain('PLAZO_POR_VENCER');
  });

  it('recuerda un día antes a la reserva confirmada que se hizo con más anticipación', () => {
    expect(
      hechosProgramados(unaReserva({ inicio: en(24 * HORA) }), AHORA),
    ).toEqual(['RECORDATORIO_DIA']);
    expect(
      hechosProgramados(unaReserva({ inicio: en(3 * HORA) }), AHORA),
    ).toEqual([]);
    expect(
      hechosProgramados(
        unaReserva({ inicio: en(20 * HORA), creadoEn: en(-HORA) }),
        AHORA,
      ),
    ).toEqual([]);
  });

  it('recuerda 2 horas antes, hasta que se abre el check-in', () => {
    expect(
      hechosProgramados(unaReserva({ inicio: en(2 * HORA) }), AHORA),
    ).toEqual(['RECORDATORIO_HORAS']);
    expect(
      hechosProgramados(unaReserva({ inicio: en(31 * MINUTO) }), AHORA),
    ).toEqual(['RECORDATORIO_HORAS']);
    expect(
      hechosProgramados(
        unaReserva({ inicio: en(2 * HORA), creadoEn: AHORA }),
        AHORA,
      ),
    ).toEqual([]);
  });

  it('avisa el check-in durante la ventana de llegada de la reserva, si aún no llegó', () => {
    expect(
      hechosProgramados(unaReserva({ inicio: en(30 * MINUTO) }), AHORA),
    ).toEqual(['CHECK_IN']);
    expect(
      hechosProgramados(unaReserva({ inicio: en(-14 * MINUTO) }), AHORA),
    ).toEqual(['CHECK_IN']);
    expect(
      hechosProgramados(unaReserva({ inicio: en(-15 * MINUTO) }), AHORA),
    ).toEqual([]);
    expect(
      hechosProgramados(
        unaReserva({ inicio: en(10 * MINUTO), checkInEn: AHORA }),
        AHORA,
      ),
    ).toEqual([]);
    expect(
      hechosProgramados(
        unaReserva({
          inicio: en(50 * MINUTO),
          ventana: { minutosAntes: 60, minutosDespues: 0 },
        }),
        AHORA,
      ),
    ).toEqual(['CHECK_IN']);
  });

  it('una reserva cancelada, vencida o en juego no recibe avisos programados', () => {
    for (const estado of [
      'CANCELADA',
      'EXPIRADA',
      'EN_JUEGO',
      'PENDIENTE_DE_VALIDACION',
    ] as const)
      expect(
        hechosProgramados(
          unaReserva({ estado, inicio: en(30 * MINUTO) }),
          AHORA,
        ),
      ).toEqual([]);
  });
});
