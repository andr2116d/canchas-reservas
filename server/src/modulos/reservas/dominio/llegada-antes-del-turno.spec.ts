import { llegoAntesDelTurno } from './llegada-antes-del-turno';

const INICIO = new Date('2026-12-05T01:00:00Z');
const LLEGADA = new Date('2026-12-05T00:05:00Z');
const unaReserva = (cambios = {}) => ({
  estado: 'EN_JUEGO' as const,
  inicio: INICIO,
  checkInEn: LLEGADA,
  ...cambios,
});

describe('llegoAntesDelTurno', () => {
  it('con check-in antes del inicio, hasta el inicio dice a qué hora llegó', () => {
    expect(
      llegoAntesDelTurno(unaReserva(), new Date('2026-12-05T00:30:00Z')),
    ).toEqual(LLEGADA);
  });

  it('desde la hora de inicio ya está en juego', () => {
    expect(llegoAntesDelTurno(unaReserva(), INICIO)).toBeNull();
  });

  it('sin check-in o en otro estado no aplica', () => {
    const antes = new Date('2026-12-05T00:30:00Z');
    expect(
      llegoAntesDelTurno(unaReserva({ checkInEn: null }), antes),
    ).toBeNull();
    expect(
      llegoAntesDelTurno(unaReserva({ estado: 'FINALIZADA' }), antes),
    ).toBeNull();
  });
});
