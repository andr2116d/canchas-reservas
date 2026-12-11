import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  lineasASusMedios,
  type PagoDelTurno,
  repartirASusMedios,
} from './devolucion-a-sus-medios';

const enLinea = (
  intentoId: number,
  medio: PagoDelTurno['medio'],
  soles: string,
): PagoDelTurno => ({ intentoId, medio, monto: Monto.crear(soles) });

const enElLocal = (
  medio: PagoDelTurno['medio'],
  soles: string,
): PagoDelTurno => ({ intentoId: null, medio, monto: Monto.crear(soles) });

describe('Devolución a los medios con que se pagó', () => {
  it('la tarjeta y el Yape pagados en línea vuelven solos, cada uno por lo que se le cobró', () => {
    const reparto = repartirASusMedios(
      [enLinea(1, 'TARJETA', '10.00'), enLinea(2, 'YAPE', '10.00')],
      Monto.crear('20.00'),
    );

    expect(reparto.porLaPasarela).toEqual([
      { intentoId: 2, medio: 'YAPE', monto: Monto.crear('10.00') },
      { intentoId: 1, medio: 'TARJETA', monto: Monto.crear('10.00') },
    ]);
    expect(reparto.resto).toEqual(Monto.desdeCentimos(0));
  });

  it('se devuelve desde el último pago hacia atrás: lo retenido sale de los primeros', () => {
    const reparto = repartirASusMedios(
      [enLinea(1, 'TARJETA', '20.00'), enLinea(2, 'YAPE', '10.00')],
      Monto.crear('15.00'),
    );

    expect(reparto.porLaPasarela).toEqual([
      { intentoId: 2, medio: 'YAPE', monto: Monto.crear('10.00') },
      { intentoId: 1, medio: 'TARJETA', monto: Monto.crear('5.00') },
    ]);
  });

  it('lo pagado con QR o en el local no vuelve solo: queda como resto; el crédito vuelve al crédito', () => {
    const reparto = repartirASusMedios(
      [
        enLinea(1, 'TARJETA', '10.00'),
        enLinea(2, 'BILLETERA', '10.00'),
        enElLocal('EFECTIVO', '5.00'),
        enElLocal('CREDITO', '5.00'),
      ],
      Monto.crear('30.00'),
    );

    expect(reparto.porLaPasarela).toEqual([
      { intentoId: 1, medio: 'TARJETA', monto: Monto.crear('10.00') },
    ]);
    expect(reparto.alCredito).toEqual(Monto.crear('5.00'));
    expect(reparto.resto).toEqual(Monto.crear('15.00'));
    expect(reparto.restoPorOrigen).toEqual([
      { origen: 'EN_EL_LOCAL', monto: Monto.crear('5.00') },
      { origen: 'BILLETERA', monto: Monto.crear('10.00') },
    ]);
  });

  it('lo pagado con crédito vuelve solo al crédito aunque nada vuelva a la pasarela', () => {
    const pagos = [enElLocal('CREDITO', '10.00'), enElLocal('EFECTIVO', '20.00')];

    expect(lineasASusMedios(pagos, Monto.crear('30.00'))).toEqual([
      { medio: 'CREDITO', monto: '10.00', vuelveSolo: true },
      { medio: 'EN_EL_LOCAL', monto: '20.00', vuelveSolo: false },
    ]);
  });

  it('si lo devuelto no llega al crédito usado, no hay nada que vuelva solo', () => {
    const pagos = [enElLocal('CREDITO', '10.00'), enElLocal('EFECTIVO', '20.00')];

    expect(lineasASusMedios(pagos, Monto.crear('20.00'))).toBeNull();
  });

  it('un Yape cobrado en el local no vuelve solo aunque sea Yape', () => {
    const reparto = repartirASusMedios(
      [enElLocal('YAPE', '10.00')],
      Monto.crear('10.00'),
    );

    expect(reparto.porLaPasarela).toEqual([]);
    expect(reparto.resto).toEqual(Monto.crear('10.00'));
    expect(reparto.restoPorOrigen).toEqual([
      { origen: 'EN_EL_LOCAL', monto: Monto.crear('10.00') },
    ]);
  });

  it('suma en una sola devolución los pagos de un mismo cobro', () => {
    const reparto = repartirASusMedios(
      [enLinea(1, 'TARJETA', '20.00'), enLinea(1, 'TARJETA', '10.00')],
      Monto.crear('30.00'),
    );

    expect(reparto.porLaPasarela).toEqual([
      { intentoId: 1, medio: 'TARJETA', monto: Monto.crear('30.00') },
    ]);
  });

  it('sin nada que devolver no pide ninguna devolución', () => {
    const reparto = repartirASusMedios(
      [enLinea(1, 'TARJETA', '10.00')],
      Monto.desdeCentimos(0),
    );

    expect(reparto.porLaPasarela).toEqual([]);
    expect(reparto.resto).toEqual(Monto.desdeCentimos(0));
    expect(reparto.alCredito).toEqual(Monto.desdeCentimos(0));
  });
});
