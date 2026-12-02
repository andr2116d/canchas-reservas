import { gradosComoOrdinal, signosNoPermitidos } from './signos-de-un-nombre';

const UNA_LETRA = /^\p{L}$/u;

describe('Signos de un nombre', () => {
  it('cambia el signo de grados por el º de N.º', () => {
    expect(gradosComoOrdinal('N° 2 y N° 3')).toBe('Nº 2 y Nº 3');
  });

  it('nombra cada signo no permitido una vez, en el orden en que aparece', () => {
    expect(signosNoPermitidos('<b>x</b>', UNA_LETRA)).toBe('«<», «>» ni «/»');
    expect(signosNoPermitidos('a@b@c', UNA_LETRA)).toBe('«@»');
  });
});
