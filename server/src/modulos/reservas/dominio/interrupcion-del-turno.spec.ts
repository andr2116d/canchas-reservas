import { Monto } from '../../../compartido/dominio/monto.value-object';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import { devolucionPorInterrupcion } from './interrupcion-del-turno';

// Hora de Lima (UTC−5) escrita en UTC.
const enLima = (hora: string) => new Date(`2026-12-11T${hora}:00.000-05:00`);
const turno = (desde: string, hasta: string, precio: string) => ({
  inicio: enLima(desde),
  fin: enLima(hasta),
  precio: Monto.crear(precio),
});

describe('devolucionPorInterrupcion', () => {
  it('devuelve la parte no jugada en proporción al precio: 30 de 60 minutos de S/ 80 son S/ 40', () => {
    const resultado = devolucionPorInterrupcion({
      turnos: [turno('20:00', '21:00', '80.00')],
      corte: enLima('20:30'),
      pagado: Monto.crear('80.00'),
    });

    expect(resultado.devolver.enSoles()).toBe('40.00');
    expect(resultado.minutosNoJugados).toBe(30);
  });

  it('con varios turnos, el que no empezó vuelve entero y el cortado en proporción', () => {
    const resultado = devolucionPorInterrupcion({
      turnos: [
        turno('19:00', '20:00', '60.00'),
        turno('20:00', '21:00', '80.00'),
      ],
      corte: enLima('19:45'),
      pagado: Monto.crear('140.00'),
    });

    // 15 de 60 minutos de S/ 60 (S/ 15) más el turno de S/ 80 entero.
    expect(resultado.devolver.enSoles()).toBe('95.00');
    expect(resultado.minutosNoJugados).toBe(75);
  });

  it('redondea a 10 céntimos hacia arriba, a favor del cliente', () => {
    const resultado = devolucionPorInterrupcion({
      turnos: [turno('20:00', '21:00', '70.00')],
      corte: enLima('20:20'),
      pagado: Monto.crear('70.00'),
    });

    // 40 de 60 minutos de S/ 70 son S/ 46.666…
    expect(resultado.devolver.enSoles()).toBe('46.70');
  });

  it('nunca devuelve más de lo pagado', () => {
    const resultado = devolucionPorInterrupcion({
      turnos: [turno('20:00', '21:00', '80.00')],
      corte: enLima('20:10'),
      pagado: Monto.crear('50.00'),
    });

    expect(resultado.devolver.enSoles()).toBe('50.00');
  });

  it('el corte debe caer dentro de la reserva, después de su inicio y antes de su fin', () => {
    const turnos = [turno('20:00', '21:00', '80.00')];
    const pagado = Monto.crear('80.00');

    for (const hora of ['20:00', '19:30', '21:00', '21:30'])
      expect(() =>
        devolucionPorInterrupcion({ turnos, corte: enLima(hora), pagado }),
      ).toThrow(ValorInvalidoError);
  });
});
