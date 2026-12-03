import { metodoDelLocal } from './cobro';

describe('metodoDelLocal', () => {
  it('conserva el efectivo, Yape o Plin con que se cobró en el local', () => {
    expect(metodoDelLocal('YAPE')).toBe('YAPE');
  });

  it('no propone la tarjeta ni el crédito para cobrar o devolver en el local', () => {
    expect(metodoDelLocal('TARJETA')).toBeNull();
    expect(metodoDelLocal('CREDITO')).toBeNull();
  });
});
