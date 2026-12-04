import { Monto } from '../../../compartido/dominio/monto.value-object';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import {
  CuentasDePagoEnMemoria,
  unaReservaPorPagar,
} from '../../../../test/pagos/dobles/cuentas-de-pago-en-memoria';
import { ConsultarPagoUseCase } from './consultar-pago.use-case';

const VERSION = '2026-11-24';

const consultar = (reserva = unaReservaPorPagar()) =>
  new ConsultarPagoUseCase(
    new CuentasDePagoEnMemoria([reserva]),
    { modo: 'DEMOSTRACION', credenciales: null, largoMaximoDelCorreo: null },
    VERSION,
  ).ejecutar(7, '7K3Q9X');

describe('ConsultarPagoUseCase', () => {
  it('muestra lo que falta para el adelanto y para el total, y el modo de la pasarela', async () => {
    const vista = await consultar(
      unaReservaPorPagar({
        pagos: [
          { concepto: 'ADELANTO', monto: Monto.crear('10'), metodo: 'YAPE' },
        ],
      }),
    );

    expect(vista).toMatchObject({
      codigo: '7K3Q9X',
      precio: '60.00',
      adelanto: '30.00',
      pagado: '10.00',
      credito: '0.00',
      falta: { ADELANTO: '20.00', TOTAL: '50.00' },
      cobrosAprobados: 0,
      maximoDeCobros: 3,
      maximoConYape: '2000.00',
      modo: 'DEMOSTRACION',
      correo: 'ana@correo.pe',
      largoMaximoDelCorreo: null,
    });
  });

  it('descuenta el crédito que se usará, sin pasar del adelanto', async () => {
    const vista = await consultar(
      unaReservaPorPagar({ credito: Monto.crear('50') }),
    );

    expect(vista.credito).toBe('30.00');
    expect(vista.falta).toEqual({ ADELANTO: '0.00', TOTAL: '30.00' });
  });

  it('pide aceptar los términos de nuevo si la cuenta aceptó otra versión', async () => {
    const vista = await consultar(
      unaReservaPorPagar({ versionAceptada: '2026-01-01' }),
    );

    expect(vista.condiciones).toMatchObject({
      version: VERSION,
      aceptarTerminos: true,
    });
  });

  it('una reserva ajena o con otro formato de código no existe', async () => {
    const caso = new ConsultarPagoUseCase(
      new CuentasDePagoEnMemoria([unaReservaPorPagar()]),
      { modo: 'DEMOSTRACION', credenciales: null, largoMaximoDelCorreo: null },
      VERSION,
    );

    await expect(caso.ejecutar(8, '7K3Q9X')).rejects.toThrow(
      ReservaNoEncontradaError,
    );
    await expect(caso.ejecutar(7, 'x')).rejects.toThrow(
      ReservaNoEncontradaError,
    );
  });
});
