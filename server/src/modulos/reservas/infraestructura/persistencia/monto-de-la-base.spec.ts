import { Prisma } from '../../../../generated/prisma/client';
import { aMonto } from './monto-de-la-base';

describe('Monto leído de la base', () => {
  it('reconstruye los soles con sus céntimos', () => {
    expect(aMonto(new Prisma.Decimal('22.63')).enSoles()).toBe('22.63');
    expect(aMonto(new Prisma.Decimal('30')).enSoles()).toBe('30.00');
  });

  it('un monto guardado en cero se lee como cero, sin fallar', () => {
    expect(aMonto(new Prisma.Decimal('0')).centimos).toBe(0);
  });
});
