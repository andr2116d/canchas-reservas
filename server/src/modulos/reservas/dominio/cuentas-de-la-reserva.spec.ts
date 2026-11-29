import { Monto } from '../../../compartido/dominio/monto.value-object';
import { cuentasDeLaAusencia, saldoDeLaReserva } from './cuentas-de-la-reserva';

const soles = (texto: string) => Monto.crear(texto);

describe('Cuentas de la reserva', () => {
  it('el saldo es el precio menos lo pagado', () => {
    expect(saldoDeLaReserva(soles('80.00'), soles('40.00')).enSoles()).toBe(
      '40.00',
    );
  });

  it('si se pagó todo, o de más, no queda saldo', () => {
    expect(saldoDeLaReserva(soles('80.00'), soles('80.00')).enSoles()).toBe(
      '0.00',
    );
    expect(saldoDeLaReserva(soles('80.00'), soles('90.00')).enSoles()).toBe(
      '0.00',
    );
  });

  it('una ausencia retiene el adelanto y devuelve lo pagado por encima', () => {
    const cuentas = cuentasDeLaAusencia({
      adelanto: soles('40.00'),
      pagado: soles('80.00'),
    });

    expect(cuentas.retenido.enSoles()).toBe('40.00');
    expect(cuentas.porDevolver.enSoles()).toBe('40.00');
  });

  it('una ausencia que pagó menos que el adelanto retiene solo lo pagado', () => {
    const cuentas = cuentasDeLaAusencia({
      adelanto: soles('40.00'),
      pagado: soles('25.50'),
    });

    expect(cuentas.retenido.enSoles()).toBe('25.50');
    expect(cuentas.porDevolver.enSoles()).toBe('0.00');
  });
});
