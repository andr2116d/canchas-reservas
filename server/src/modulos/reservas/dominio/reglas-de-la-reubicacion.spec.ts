import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import {
  canchaDeDestino,
  esReubicable,
  motivoDeReubicacion,
  turnoSigueEnPie,
} from './reglas-de-la-reubicacion';
import type { EstadoDeReserva } from './reserva.repository';

describe('esReubicable', () => {
  it.each<[EstadoDeReserva, boolean]>([
    ['PENDIENTE_DE_PAGO', true],
    ['CONFIRMADA', true],
    ['EN_JUEGO', false],
    ['PENDIENTE_DE_VALIDACION', false],
    ['EXPIRADA', false],
    ['CANCELADA', false],
    ['AUSENTE', false],
    ['FINALIZADA', false],
  ])('%s: %s', (estado, esperado) => {
    expect(esReubicable(estado)).toBe(esperado);
  });
});

describe('turnoSigueEnPie', () => {
  const FIN = new Date('2026-11-28T01:00:00.000Z');

  it('cuenta mientras el turno dura, aunque ya haya empezado', () => {
    expect(turnoSigueEnPie(FIN, new Date('2026-11-28T00:30:00.000Z'))).toBe(
      true,
    );
  });

  it('al llegar la hora de fin ya no hay turno', () => {
    expect(turnoSigueEnPie(FIN, FIN)).toBe(false);
    expect(turnoSigueEnPie(FIN, new Date('2026-11-28T01:00:01.000Z'))).toBe(
      false,
    );
  });
});

describe('motivoDeReubicacion', () => {
  it('acepta de 10 a 300 caracteres y recorta los espacios', () => {
    expect(motivoDeReubicacion('  Se rompió el arco.  ')).toBe(
      'Se rompió el arco.',
    );
    expect(motivoDeReubicacion('a'.repeat(10))).toHaveLength(10);
    expect(motivoDeReubicacion('a'.repeat(300))).toHaveLength(300);
  });

  it.each([undefined, '', '   ', 'Corto', 'a'.repeat(301)])(
    'rechaza %p',
    (texto) => {
      expect(() => motivoDeReubicacion(texto)).toThrow(
        new ValorInvalidoError('Escribe un motivo de 10 a 300 caracteres.'),
      );
    },
  );

  it('cuenta los caracteres sin los espacios de los bordes', () => {
    expect(() => motivoDeReubicacion(`  ${'a'.repeat(9)}  `)).toThrow(
      ValorInvalidoError,
    );
  });
});

describe('canchaDeDestino', () => {
  it('acepta un número de cancha', () => {
    expect(canchaDeDestino(3)).toBe(3);
  });

  it.each([undefined, 0, -1, 1.5, Number.NaN])('rechaza %p', (valor) => {
    expect(() => canchaDeDestino(valor)).toThrow(
      new ValorInvalidoError('Elige la cancha a la que pasa la reserva.'),
    );
  });
});
