import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import { motivoDeCorreccion, sinLlegar } from './reglas-de-la-ausencia';

const FIN_DE_LA_TOLERANCIA = new Date('2026-11-22T19:15:00.000-05:00');
const mas = (ms: number) => new Date(FIN_DE_LA_TOLERANCIA.getTime() + ms);

describe('sinLlegar', () => {
  it('una confirmada queda sin llegar recién después de terminar la tolerancia', () => {
    expect(sinLlegar('CONFIRMADA', FIN_DE_LA_TOLERANCIA, mas(0))).toBe(false);
    expect(sinLlegar('CONFIRMADA', FIN_DE_LA_TOLERANCIA, mas(1))).toBe(true);
  });

  it.each(['EN_JUEGO', 'AUSENTE', 'PENDIENTE_DE_PAGO'] as const)(
    'una reserva %s no queda sin llegar',
    (estado) => {
      expect(sinLlegar(estado, FIN_DE_LA_TOLERANCIA, mas(60_000))).toBe(false);
    },
  );
});

describe('motivoDeCorreccion', () => {
  it('acepta de 10 a 300 caracteres sin contar los espacios de los extremos', () => {
    expect(motivoDeCorreccion(`  ${'a'.repeat(10)}  `)).toBe('a'.repeat(10));
    expect(motivoDeCorreccion('a'.repeat(300))).toHaveLength(300);
  });

  it.each([undefined, '         ', 'a'.repeat(9), 'a'.repeat(301)])(
    'rechaza %j',
    (motivo) => {
      expect(() => motivoDeCorreccion(motivo)).toThrow(ValorInvalidoError);
    },
  );
});
