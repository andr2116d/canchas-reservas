import { Monto } from '../../../compartido/dominio/monto.value-object';
import type { PagoDelTurno } from './devolucion-a-sus-medios';
import { planDeInterrupcion } from './plan-de-interrupcion';

const enLinea = (
  intentoId: number,
  medio: 'TARJETA' | 'YAPE',
  soles: string,
): PagoDelTurno => ({
  intentoId,
  medio,
  monto: Monto.crear(soles),
});
const enElLocal = (
  medio: PagoDelTurno['medio'],
  soles: string,
): PagoDelTurno => ({
  intentoId: null,
  medio,
  monto: Monto.crear(soles),
});
const enSoles = (plan: ReturnType<typeof planDeInterrupcion>) => ({
  dinero: plan.devolucionEnDinero.enSoles(),
  credito: plan.devolucionAlCredito.enSoles(),
  pasarela: plan.porLaPasarela.map((p) => `${p.medio} ${p.monto.enSoles()}`),
});

describe('planDeInterrupcion', () => {
  it('a sus medios: desde el último pago, la tarjeta vuelve sola y lo pagado en el local lo entrega recepción', () => {
    const pagos = [
      enLinea(7, 'TARJETA', '40.00'),
      enElLocal('EFECTIVO', '40.00'),
    ];

    expect(
      enSoles(planDeInterrupcion(Monto.crear('60.00'), pagos, 'A_SUS_MEDIOS')),
    ).toEqual({
      dinero: '40.00',
      credito: '0.00',
      pasarela: ['TARJETA 20.00'],
    });
  });

  it('lo pagado con crédito vuelve siempre al crédito', () => {
    const pagos = [enElLocal('CREDITO', '30.00')];

    expect(
      enSoles(planDeInterrupcion(Monto.crear('30.00'), pagos, 'A_SUS_MEDIOS')),
    ).toEqual({
      dinero: '0.00',
      credito: '30.00',
      pasarela: [],
    });
  });

  it('todo como crédito no pide nada a la pasarela ni a recepción', () => {
    const pagos = [enLinea(7, 'YAPE', '40.00'), enElLocal('EFECTIVO', '40.00')];

    expect(
      enSoles(planDeInterrupcion(Monto.crear('60.00'), pagos, 'CREDITO')),
    ).toEqual({
      dinero: '0.00',
      credito: '60.00',
      pasarela: [],
    });
  });
});
