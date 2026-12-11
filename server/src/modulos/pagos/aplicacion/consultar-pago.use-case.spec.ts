import { Monto } from '../../../compartido/dominio/monto.value-object';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import {
  CuentasDePagoEnMemoria,
  unaReservaPorPagar,
} from '../../../../test/pagos/dobles/cuentas-de-pago-en-memoria';
import { OrdenesConQrEnMemoria } from '../../../../test/pagos/dobles/ordenes-con-qr-en-memoria';
import { ConsultarPagoUseCase } from './consultar-pago.use-case';

const VERSION = '2026-11-24';

const PASARELA = {
  modo: 'DEMOSTRACION' as const,
  credenciales: null,
  largoMaximoDelCorreo: null,
};

function unCaso(cuentas: CuentasDePagoEnMemoria, pagoConQr = true) {
  return new ConsultarPagoUseCase({
    cuentas,
    pasarela: PASARELA,
    version: VERSION,
    ordenes: new OrdenesConQrEnMemoria(cuentas),
    pagoConQr,
  });
}

const consultar = (reserva = unaReservaPorPagar()) =>
  unCaso(new CuentasDePagoEnMemoria([reserva])).ejecutar(7, '7K3Q9X');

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
      boletaSinDocumentoHasta: '700.00',
      conQr: { minimo: '6.00', maximo: '500.00' },
      qrEnCurso: null,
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
    const caso = unCaso(new CuentasDePagoEnMemoria([unaReservaPorPagar()]));

    await expect(caso.ejecutar(8, '7K3Q9X')).rejects.toThrow(
      ReservaNoEncontradaError,
    );
    await expect(caso.ejecutar(7, 'x')).rejects.toThrow(
      ReservaNoEncontradaError,
    );
  });

  it('con un QR esperando, dice cuánto es y hasta cuándo se puede pagar', async () => {
    const reserva = unaReservaPorPagar();
    const cuentas = new CuentasDePagoEnMemoria([reserva]);
    cuentas.intentos.push({
      id: 1,
      codigo: '7K3Q9X',
      objetivo: 'ADELANTO',
      monto: Monto.crear('30'),
      medio: 'BILLETERA',
      estado: 'EN_CURSO',
      creadoEn: new Date('2026-12-10T15:00:00Z'),
      mensaje: null,
      autenticacionPedidaEn: null,
      autenticacionEnviadaEn: null,
      codigoDeOrden: 'ord_test_1',
      qr: 'https://niubizqr.pagoefectivo.pe/1.png',
    });

    const vista = await unCaso(cuentas).ejecutar(7, '7K3Q9X');

    expect(vista.qrEnCurso).toEqual({
      monto: '30.00',
      venceEn: reserva.venceEn,
    });
  });

  it('con QR desactivado baja el tope a 2 cobros, oculta conQr y conserva un QR en curso previo', async () => {
    const reserva = unaReservaPorPagar();
    const cuentas = new CuentasDePagoEnMemoria([reserva]);
    cuentas.intentos.push({
      id: 1,
      codigo: '7K3Q9X',
      objetivo: 'ADELANTO',
      monto: Monto.crear('30'),
      medio: 'BILLETERA',
      estado: 'EN_CURSO',
      creadoEn: new Date('2026-12-10T15:00:00Z'),
      mensaje: null,
      autenticacionPedidaEn: null,
      autenticacionEnviadaEn: null,
      codigoDeOrden: 'ord_test_1',
      qr: 'https://niubizqr.pagoefectivo.pe/1.png',
    });

    const vista = await unCaso(cuentas, false).ejecutar(7, '7K3Q9X');

    expect(vista.maximoDeCobros).toBe(2);
    expect(vista.conQr).toBeNull();
    expect(vista.qrEnCurso).toEqual({
      monto: '30.00',
      venceEn: reserva.venceEn,
    });
  });
});
