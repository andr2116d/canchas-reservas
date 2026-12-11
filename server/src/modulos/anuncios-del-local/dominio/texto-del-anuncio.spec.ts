import { horaHablada, textoDelAnuncio } from './texto-del-anuncio';

const AHORA = new Date('2026-12-06T22:00:00.000Z'); // domingo 6, 17:00 en Lima
const HOY_A_LAS_20 = new Date('2026-12-07T01:00:00.000Z');

describe('horaHablada', () => {
  it.each([
    ['2026-12-07T01:00:00.000Z', 'a las 8 de la noche'],
    ['2026-12-07T01:30:00.000Z', 'a las 8 y media de la noche'],
    ['2026-12-06T18:15:00.000Z', 'a la 1 y cuarto de la tarde'],
    ['2026-12-06T17:00:00.000Z', 'a las 12 del mediodía'],
    ['2026-12-06T14:45:00.000Z', 'a las 9 y 45 de la mañana'],
    ['2026-12-06T05:00:00.000Z', 'a las 12 de la noche'],
  ])('dice %s como «%s»', (instante, esperado) => {
    expect(horaHablada(new Date(instante))).toBe(esperado);
  });
});

describe('textoDelAnuncio', () => {
  const datos = {
    nombre: 'Valeria',
    cancha: 'Cancha 3',
    inicio: HOY_A_LAS_20,
    porPagar: false,
    ahora: AHORA,
  };

  it('anuncia la reserva nueva con el día y la hora, y si falta pagarla', () => {
    expect(textoDelAnuncio('NUEVA_RESERVA', datos)).toBe(
      'Nueva reserva de Valeria: Cancha 3, hoy a las 8 de la noche.',
    );
    expect(
      textoDelAnuncio('NUEVA_RESERVA', {
        ...datos,
        porPagar: true,
        inicio: new Date('2026-12-08T01:00:00.000Z'),
      }),
    ).toBe(
      'Nueva reserva de Valeria: Cancha 3, mañana a las 8 de la noche. Falta el pago.',
    );
    expect(
      textoDelAnuncio('NUEVA_RESERVA', {
        ...datos,
        inicio: new Date('2026-12-13T01:00:00.000Z'),
      }),
    ).toBe(
      'Nueva reserva de Valeria: Cancha 3, el sábado 12 a las 8 de la noche.',
    );
  });

  it('dice que la reserva quedó pagada y confirmada, con su cancha, día y hora', () => {
    expect(textoDelAnuncio('RESERVA_CONFIRMADA', datos)).toBe(
      'La reserva de Valeria quedó pagada y confirmada: Cancha 3, hoy a las 8 de la noche.',
    );
  });

  it('dice la llegada, el inicio, el aviso del final y el fin', () => {
    expect(textoDelAnuncio('LLEGADA', datos)).toBe(
      'Valeria llegó para su turno en la Cancha 3.',
    );
    expect(textoDelAnuncio('INICIO_DEL_TURNO', datos)).toBe(
      'Empieza el turno de Valeria en la Cancha 3. ¡Buen partido!',
    );
    expect(textoDelAnuncio('FIN_CERCANO', datos)).toBe(
      'Faltan cinco minutos para que termine el turno en la Cancha 3.',
    );
    expect(textoDelAnuncio('FIN_DEL_TURNO', datos)).toBe(
      'Terminó el turno de Valeria en la Cancha 3.',
    );
  });

  it('invita a pagar en recepción si hay un turno seguido disponible', () => {
    expect(textoDelAnuncio('FIN_CERCANO', { ...datos, puedeContinuar: true })).toContain(
      'Si desean seguir en esta cancha, acérquense a recepción para consultar y pagar el siguiente turno.',
    );
  });

  it('nombra bien una cancha que no se llama «Cancha»', () => {
    expect(
      textoDelAnuncio('LLEGADA', { ...datos, cancha: 'La Bombonera' }),
    ).toBe('Valeria llegó para su turno en la cancha La Bombonera.');
  });
});
