import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import { TurnoNoDisponibleError } from './turno-no-disponible.error';
import {
  elegirTurnosSeguidos,
  type TurnoDeLaCancha,
  TurnosOcupadosError,
} from './turnos-seguidos';

function unTurno(desde: string, hasta: string, libre = true): TurnoDeLaCancha {
  return { desde, hasta, libre };
}

/** De 16:00 a 22:00, turnos de una hora. */
const DEL_DIA = [
  unTurno('16:00', '17:00'),
  unTurno('17:00', '18:00'),
  unTurno('18:00', '19:00'),
  unTurno('19:00', '20:00'),
  unTurno('20:00', '21:00'),
  unTurno('21:00', '22:00'),
];

const desdes = (turnos: TurnoDeLaCancha[]) => turnos.map((t) => t.desde);

describe('Elegir turnos seguidos en una cancha', () => {
  it('un solo turno es el elegido, como hoy', () => {
    expect(desdes(elegirTurnosSeguidos(DEL_DIA, '19:00', 1))).toEqual([
      '19:00',
    ]);
  });

  it('varios turnos son el elegido y los que le siguen', () => {
    expect(desdes(elegirTurnosSeguidos(DEL_DIA, '18:00', 3))).toEqual([
      '18:00',
      '19:00',
      '20:00',
    ]);
  });

  it('llega justo hasta el cierre', () => {
    expect(desdes(elegirTurnosSeguidos(DEL_DIA, '20:00', 2))).toEqual([
      '20:00',
      '21:00',
    ]);
  });

  it('si no caben hasta el cierre, dice cuántos caben desde esa hora', () => {
    const elegir = () => elegirTurnosSeguidos(DEL_DIA, '20:00', 3);

    expect(elegir).toThrow(ReglaInvalidaError);
    expect(elegir).toThrow(
      expect.objectContaining({
        errores: { turnos: 'Desde las 20:00 hay 2 turnos hasta el cierre.' },
      }) as Error,
    );
  });

  it('desde el último turno dice «1 turno» en singular', () => {
    expect(() => elegirTurnosSeguidos(DEL_DIA, '21:00', 2)).toThrow(
      expect.objectContaining({
        errores: { turnos: 'Desde las 21:00 hay 1 turno hasta el cierre.' },
      }) as Error,
    );
  });

  it('si la hora elegida no es un turno del día, no está disponible', () => {
    expect(() => elegirTurnosSeguidos(DEL_DIA, '18:30', 1)).toThrow(
      TurnosOcupadosError,
    );
  });

  it('con un solo turno pedido, el aviso es el de siempre: ese turno ya no está libre', () => {
    const ocupado = DEL_DIA.map((turno) =>
      turno.desde === '19:00' ? { ...turno, libre: false } : turno,
    );

    expect(() => elegirTurnosSeguidos(ocupado, '19:00', 1)).toThrow(
      expect.objectContaining({
        message: 'Este turno ya no está libre. Elige otro.',
        datos: { ocupados: ['19:00'], otrasCanchas: [] },
      }) as Error,
    );
  });

  it('un turno ocupado es un turno no disponible, para quien ya lo atendía así', () => {
    const ocupado = DEL_DIA.map((turno) => ({ ...turno, libre: false }));

    expect(() => elegirTurnosSeguidos(ocupado, '19:00', 2)).toThrow(
      TurnoNoDisponibleError,
    );
  });

  it('si uno de los turnos ya no está libre, dice cuál, sin separar ninguno', () => {
    const conUnoOcupado = DEL_DIA.map((turno) =>
      turno.desde === '19:00' ? { ...turno, libre: false } : turno,
    );

    const elegir = () => elegirTurnosSeguidos(conUnoOcupado, '18:00', 3);

    expect(elegir).toThrow(TurnosOcupadosError);
    expect(elegir).toThrow(
      expect.objectContaining({
        message:
          'El turno de las 19:00 ya no está libre. Elige otro horario u otra cancha.',
        datos: { ocupados: ['19:00'], otrasCanchas: [] },
      }) as Error,
    );
  });

  it('si varios ya no están libres, los nombra todos', () => {
    const ocupados = DEL_DIA.map((turno) =>
      ['18:00', '20:00'].includes(turno.desde)
        ? { ...turno, libre: false }
        : turno,
    );

    expect(() => elegirTurnosSeguidos(ocupados, '18:00', 3)).toThrow(
      expect.objectContaining({
        message:
          'Los turnos de las 18:00 y las 20:00 ya no están libres. Elige otro horario u otra cancha.',
        datos: { ocupados: ['18:00', '20:00'], otrasCanchas: [] },
      }) as Error,
    );
  });

  it('un turno que no sigue al anterior corta la reserva: no se juntan turnos con un hueco', () => {
    const conHueco = [unTurno('16:00', '17:00'), unTurno('17:30', '18:30')];

    expect(() => elegirTurnosSeguidos(conHueco, '16:00', 2)).toThrow(
      expect.objectContaining({
        errores: { turnos: 'Desde las 16:00 hay 1 turno hasta el cierre.' },
      }) as Error,
    );
  });

  it('rechaza una cantidad que no es un entero de al menos 1', () => {
    for (const cantidad of [0, -1, 1.5, Number.NaN]) {
      expect(() => elegirTurnosSeguidos(DEL_DIA, '16:00', cantidad)).toThrow(
        expect.objectContaining({
          errores: { turnos: 'Elige cuántos turnos seguidos, desde 1.' },
        }) as Error,
      );
    }
  });
});
