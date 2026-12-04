import {
  claveDelAvisoValida,
  leerClaveDelAviso,
  ordenDelEvento,
} from './evento-de-culqi';

const CLAVE = 'k'.repeat(40);

describe('Aviso de Culqi', () => {
  describe('ordenDelEvento', () => {
    it('lee la orden de un cambio de estado, con data en texto como la documenta Culqi', () => {
      expect(
        ordenDelEvento({
          object: 'event',
          type: 'order.status.changed',
          data: '{"object":"order","id":"ord_live_TxHV5eiXSAeDJHoW","state":"paid"}',
        }),
      ).toBe('ord_live_TxHV5eiXSAeDJHoW');
    });

    it('también si data llega como objeto', () => {
      expect(
        ordenDelEvento({
          type: 'order.status.changed',
          data: { object: 'order', id: 'ord_test_abc123' },
        }),
      ).toBe('ord_test_abc123');
    });

    it.each([
      [
        'otro evento',
        { type: 'charge.succeeded', data: '{"id":"ord_test_abc"}' },
      ],
      [
        'un id que no es de orden',
        { type: 'order.status.changed', data: '{"id":"../x"}' },
      ],
      ['data que no es JSON', { type: 'order.status.changed', data: '{roto' }],
      ['sin cuerpo', null],
    ])('ignora %s', (_caso, cuerpo) => {
      expect(ordenDelEvento(cuerpo)).toBeNull();
    });
  });

  describe('claveDelAvisoValida', () => {
    it('acepta solo la clave configurada', () => {
      expect(claveDelAvisoValida(CLAVE, CLAVE)).toBe(true);
      expect(claveDelAvisoValida(CLAVE, 'k'.repeat(39))).toBe(false);
      expect(claveDelAvisoValida(CLAVE, 'x'.repeat(40))).toBe(false);
    });

    it('sin clave configurada no acepta ningún aviso', () => {
      expect(claveDelAvisoValida(null, '')).toBe(false);
      expect(claveDelAvisoValida(null, CLAVE)).toBe(false);
    });
  });

  describe('leerClaveDelAviso', () => {
    it('sin clave no se reciben avisos; con una corta o rara no arranca', () => {
      expect(leerClaveDelAviso({})).toBeNull();
      expect(leerClaveDelAviso({ CULQI_CLAVE_DEL_AVISO: CLAVE })).toBe(CLAVE);
      expect(() =>
        leerClaveDelAviso({ CULQI_CLAVE_DEL_AVISO: 'corta' }),
      ).toThrow(/al menos 32/);
      expect(() =>
        leerClaveDelAviso({ CULQI_CLAVE_DEL_AVISO: `${CLAVE}/../` }),
      ).toThrow(/al menos 32/);
    });
  });
});
