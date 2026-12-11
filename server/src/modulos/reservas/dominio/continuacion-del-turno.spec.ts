import {
  sePuedeConsultarContinuacion,
  validarContinuacion,
} from './continuacion-del-turno';
import type { TurnoContiguo } from '../../disponibilidad/api-disponibilidad';

const inicio = new Date('2026-12-10T13:00:00Z');
const fin = new Date('2026-12-10T14:00:00Z');
const turno: TurnoContiguo = {
  cancha: {
    id: 3,
    nombre: 'Cancha 3',
    tipo: 'FUTBOL_5',
    tieneIluminacion: true,
  },
  inicio,
  fin,
  estado: 'YA_EMPEZO',
  precio: '80.00',
  adelanto: '40.00',
};
const reserva = {
  estado: 'EN_JUEGO',
  inicio: new Date('2026-12-10T12:00:00Z'),
  fin: inicio,
};

describe('continuación del turno', () => {
  it.each(['12:30:00', '12:59:00', '13:01:00', '13:15:00'])(
    'permite pagar el mismo turno a las %s con el precio y fin pactados',
    (hora) => {
      const ahora = new Date(`2026-12-10T${hora}Z`);
      expect(
        validarContinuacion({ reserva, turno, ahora, tolerancia: 15 }),
      ).toMatchObject({ fin, precio: '80.00' });
    },
  );

  it('rechaza al superar la tolerancia o si el turno añadido ya terminó', () => {
    expect(() =>
      validarContinuacion({
        reserva,
        turno,
        ahora: new Date('2026-12-10T13:15:00.001Z'),
        tolerancia: 15,
      }),
    ).toThrow(/tolerancia/);
    expect(() =>
      validarContinuacion({ reserva, turno, ahora: fin, tolerancia: 120 }),
    ).toThrow(/terminó/);
  });

  it('rechaza si falta el turno contiguo o ya se cerró la reserva', () => {
    expect(() =>
      validarContinuacion({ reserva, ahora: inicio, tolerancia: 15 }),
    ).toThrow(/siguiente turno/);
    expect(() =>
      validarContinuacion({
        reserva: { ...reserva, estado: 'FINALIZADA' },
        turno,
        ahora: inicio,
        tolerancia: 15,
      }),
    ).toThrow(/en juego/);
    expect(
      sePuedeConsultarContinuacion(reserva, new Date('2026-12-10T11:59:00Z')),
    ).toBe(false);
  });
});
