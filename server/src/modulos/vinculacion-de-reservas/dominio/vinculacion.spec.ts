import {
  contactosDeLaFicha,
  puedeConfirmarCodigo,
  siguienteIntento,
} from './vinculacion';

describe('vinculación de reservas', () => {
  const ahora = new Date('2026-12-10T20:00:00Z');
  const venceEn = new Date(ahora.getTime() + 1000);

  it('elige solo contactos confirmados que coinciden con lo escrito y no se comparten', () => {
    expect(
      contactosDeLaFicha(
        { celular: 'celular-original', correo: 'correo-original' },
        { celular: 'celular-original', correo: 'correo-de-la-cuenta' },
        { celular: false, correo: false },
      ),
    ).toEqual(['WHATSAPP']);
    expect(
      contactosDeLaFicha(
        { celular: 'compartido', correo: 'antiguo' },
        { celular: 'compartido', correo: 'antiguo' },
        { celular: true, correo: false },
      ),
    ).toEqual(['CORREO']);
  });

  it('excluye los contactos que nunca se confirmaron aunque coincidan los datos de la cuenta', () => {
    expect(
      contactosDeLaFicha(
        { celular: null, correo: null },
        { celular: 'celular', correo: 'correo' },
        { celular: false, correo: false },
      ),
    ).toEqual([]);
  });

  it('rechaza en el instante en que vence o se agotan los intentos', () => {
    expect(puedeConfirmarCodigo({ venceEn, intentos: 0 }, ahora)).toBe(true);
    expect(puedeConfirmarCodigo({ venceEn, intentos: 5 }, ahora)).toBe(false);
    expect(puedeConfirmarCodigo({ venceEn, intentos: 0 }, venceEn)).toBe(false);
  });

  it('cuenta el quinto intento sin abrir el historial si el código no coincide', () => {
    expect(siguienteIntento(4, false)).toEqual({
      intentos: 5,
      vincular: false,
    });
    expect(siguienteIntento(4, true)).toEqual({ intentos: 5, vincular: true });
  });
});
