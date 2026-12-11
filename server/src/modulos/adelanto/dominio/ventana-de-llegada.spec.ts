import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import { momentoEnLima } from '../../../compartido/dominio/momento-en-lima';
import {
  leerMinutos,
  limitesDeLlegada,
  VENTANA_INICIAL,
} from './ventana-de-llegada';

describe('Minutos de la ventana de llegada', () => {
  it.each([0, 45, 120])('acepta %i minutos', (minutos) => {
    expect(leerMinutos(minutos)).toBe(minutos);
  });

  it.each([-1, 121, 1.5, Number.NaN])('rechaza %p minutos', (minutos) => {
    expect(() => leerMinutos(minutos)).toThrow(
      new ValorInvalidoError('Ingresa un número entero de 0 a 120.'),
    );
  });
});

describe('Límites de llegada de un turno', () => {
  it('van desde los minutos antes hasta los minutos después del inicio', () => {
    const inicio = momentoEnLima('2026-12-01', '20:00');

    expect(
      limitesDeLlegada(inicio, { minutosAntes: 30, minutosDespues: 15 }),
    ).toEqual({
      desde: momentoEnLima('2026-12-01', '19:30'),
      hasta: momentoEnLima('2026-12-01', '20:15'),
    });
  });

  it('sin ventana guardada usa la inicial', () => {
    const inicio = momentoEnLima('2026-12-01', '20:00');

    expect(limitesDeLlegada(inicio)).toEqual(
      limitesDeLlegada(inicio, VENTANA_INICIAL),
    );
  });

  it('no empieza antes de la medianoche del día del turno', () => {
    const inicio = momentoEnLima('2026-12-01', '00:30');

    expect(
      limitesDeLlegada(inicio, { minutosAntes: 120, minutosDespues: 0 }).desde,
    ).toEqual(momentoEnLima('2026-12-01', '00:00'));
  });

  it('termina antes de que acabe el día del turno', () => {
    const inicio = momentoEnLima('2026-12-01', '23:30');
    const finDelDia = momentoEnLima('2026-12-01', '24:00');

    expect(
      limitesDeLlegada(inicio, { minutosAntes: 0, minutosDespues: 120 }).hasta,
    ).toEqual(new Date(finDelDia.getTime() - 1));
  });

  it('con varios turnos abre antes del primero y cierra tras la tolerancia del último', () => {
    const primero = momentoEnLima('2026-12-01', '08:00');
    const ultimo = momentoEnLima('2026-12-01', '11:00');

    expect(
      limitesDeLlegada(primero, { minutosAntes: 30, minutosDespues: 15 }, ultimo),
    ).toEqual({
      desde: momentoEnLima('2026-12-01', '07:30'),
      hasta: momentoEnLima('2026-12-01', '11:15'),
    });
  });

  it('si el último recibido es anterior al primero, no acorta la ventana', () => {
    const primero = momentoEnLima('2026-12-01', '10:00');
    const anterior = momentoEnLima('2026-12-01', '09:00');

    expect(
      limitesDeLlegada(primero, { minutosAntes: 30, minutosDespues: 15 }, anterior),
    ).toEqual({
      desde: momentoEnLima('2026-12-01', '09:30'),
      hasta: momentoEnLima('2026-12-01', '10:15'),
    });
  });
});
