import { OrdenesConQrEnMemoria } from '../../../../test/pagos/dobles/ordenes-con-qr-en-memoria';
import {
  ConflictoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import {
  CuentasDePagoEnMemoria,
  unaReservaPorPagar,
} from '../../../../test/pagos/dobles/cuentas-de-pago-en-memoria';
import {
  AvisosDePagoDePrueba,
  PasarelaDePrueba,
} from '../../../../test/pagos/dobles/pasarela-de-prueba';
import type { PedidoDePago } from '../dominio/apertura-del-cobro';
import { PagarReservaUseCase } from './pagar-reserva.use-case';

const VERSION = '2026-11-24';

const unPedido = (cambios: Partial<PedidoDePago> = {}): PedidoDePago => ({
  objetivo: 'ADELANTO',
  medio: 'TARJETA',
  monto: '30',
  token: 'tkn_test_1',
  aceptaCondiciones: true,
  versionDeCondiciones: VERSION,
  ...cambios,
});

function preparar(reserva = unaReservaPorPagar(), pagoConQr = true) {
  const cuentas = new CuentasDePagoEnMemoria([reserva]);
  const pasarela = new PasarelaDePrueba();
  const avisos = new AvisosDePagoDePrueba();
  const reloj = new RelojDePrueba(new Date('2026-12-10T15:00:00Z'));
  const caso = new PagarReservaUseCase({
    cuentas,
    ordenes: new OrdenesConQrEnMemoria(cuentas),
    pasarela,
    avisos,
    reloj,
    version: VERSION,
    pagoConQr,
  });
  return { caso, cuentas, pasarela, avisos, reserva };
}

describe('PagarReservaUseCase', () => {
  it('cobra la parte, guarda el pago y confirma la reserva al completar el adelanto', async () => {
    const { caso, pasarela, avisos, reserva } = preparar();

    const resultado = await caso.ejecutar(7, '7K3Q9X', unPedido());

    expect(resultado).toEqual({
      codigo: '7K3Q9X',
      estado: 'CONFIRMADA',
      aprobado: true,
      mensaje: null,
      pideAutenticacion: false,
    });
    expect(pasarela.cobros[0]).toMatchObject({
      intentoId: 1,
      codigoDeReserva: '7K3Q9X',
      token: 'tkn_test_1',
    });
    expect(pasarela.cobros[0].monto.enSoles()).toBe('30.00');
    expect(reserva.pagos).toEqual([
      { concepto: 'ADELANTO', monto: Monto.crear('30'), metodo: 'TARJETA' },
    ]);
    expect(avisos.enviados).toEqual(['pagada 7K3Q9X 7']);
  });

  it('una parte deja la reserva esperando el resto', async () => {
    const { caso, avisos } = preparar();

    const resultado = await caso.ejecutar(
      7,
      '7K3Q9X',
      unPedido({ monto: '10', medio: 'YAPE' }),
    );

    expect(resultado.estado).toBe('PENDIENTE_DE_PAGO');
    expect(avisos.enviados).toEqual([]);
  });

  it('un cobro rechazado devuelve el motivo y la reserva sigue esperando el pago', async () => {
    const { caso, pasarela, reserva } = preparar();
    pasarela.respuesta = { aprobado: false, mensaje: 'Fondos insuficientes.' };

    const resultado = await caso.ejecutar(7, '7K3Q9X', unPedido());

    expect(resultado).toEqual({
      codigo: '7K3Q9X',
      estado: 'PENDIENTE_DE_PAGO',
      aprobado: false,
      mensaje: 'Fondos insuficientes.',
      pideAutenticacion: false,
    });
    expect(reserva.pagos).toEqual([]);
  });

  it('si el crédito alcanza confirma sin pasar por la pasarela', async () => {
    const { caso, pasarela, avisos } = preparar(
      unaReservaPorPagar({ credito: Monto.crear('50') }),
    );

    const resultado = await caso.ejecutar(7, '7K3Q9X', unPedido({ token: '' }));

    expect(resultado.estado).toBe('CONFIRMADA');
    expect(pasarela.cobros).toEqual([]);
    expect(avisos.enviados).toEqual(['pagada 7K3Q9X 7']);
  });

  it('guarda la versión de las condiciones que aceptó', async () => {
    const { caso, reserva } = preparar();

    await caso.ejecutar(7, '7K3Q9X', unPedido());

    expect(reserva.versionAceptada).toBe(VERSION);
  });

  it('rechaza el pago con QR cuando está desactivado sin abrir orden en la pasarela', async () => {
    const { caso, pasarela, cuentas } = preparar(unaReservaPorPagar(), false);

    await expect(
      caso.ejecutar(7, '7K3Q9X', unPedido({ medio: 'BILLETERA', token: '' })),
    ).rejects.toThrow(ReglaInvalidaError);
    expect(pasarela.ordenes).toEqual([]);
    expect(cuentas.intentos).toEqual([]);
  });

  it('si la pasarela no responde, el cobro queda en curso y se pide revisar después', async () => {
    const { caso, pasarela, cuentas } = preparar();
    pasarela.respuesta = 'SIN_RESPUESTA';

    await expect(caso.ejecutar(7, '7K3Q9X', unPedido())).rejects.toThrow(
      new ConflictoError(
        'No pudimos confirmar el pago. Revisa tu reserva en unos minutos: no se cobra dos veces.',
        {},
      ),
    );
    expect(cuentas.intentos[0].estado).toBe('EN_CURSO');
  });

  it('envía a la pasarela la huella del dispositivo para la verificación del banco', async () => {
    const { caso, pasarela } = preparar();

    await caso.ejecutar(7, '7K3Q9X', unPedido({ dispositivo: 'huella-1' }));

    expect(pasarela.cobros[0].dispositivo).toBe('huella-1');
  });

  it('si el banco pide verificar la tarjeta, el cobro espera sin cobrar ni avisar', async () => {
    const { caso, pasarela, cuentas, reserva, avisos } = preparar();
    pasarela.respuesta = { aprobado: false, pideAutenticacion: true };

    const resultado = await caso.ejecutar(7, '7K3Q9X', unPedido());

    expect(resultado).toEqual({
      codigo: '7K3Q9X',
      estado: 'PENDIENTE_DE_PAGO',
      aprobado: false,
      mensaje: null,
      pideAutenticacion: true,
    });
    expect(cuentas.intentos[0]).toMatchObject({
      estado: 'EN_CURSO',
      autenticacionPedidaEn: new Date('2026-12-10T15:00:00Z'),
    });
    expect(reserva.pagos).toEqual([]);
    expect(avisos.enviados).toEqual([]);
  });

  it('Yape no se verifica con un banco: si la pasarela lo pide, el cobro se rechaza', async () => {
    const { caso, pasarela, cuentas } = preparar();
    pasarela.respuesta = { aprobado: false, pideAutenticacion: true };

    const resultado = await caso.ejecutar(
      7,
      '7K3Q9X',
      unPedido({ medio: 'YAPE' }),
    );

    expect(resultado).toMatchObject({
      aprobado: false,
      pideAutenticacion: false,
    });
    expect(cuentas.intentos[0].estado).toBe('RECHAZADO');
  });

  it('el cargo usa el correo indicado para el pago si la cuenta tiene uno que la pasarela no acepta', async () => {
    const { caso, pasarela } = preparar(
      unaReservaPorPagar({ correoDeLaCuenta: `${'a'.repeat(45)}@correo.pe` }),
    );

    await caso.ejecutar(7, '7K3Q9X', unPedido({ correo: 'otro@correo.pe' }));

    expect(pasarela.cobros[0].pagador.correo).toBe('otro@correo.pe');
  });

  it('sin otro correo, una cuenta con uno de más de 50 caracteres no abre el cobro', async () => {
    const { caso, pasarela, cuentas } = preparar(
      unaReservaPorPagar({ correoDeLaCuenta: `${'a'.repeat(45)}@correo.pe` }),
    );

    await expect(caso.ejecutar(7, '7K3Q9X', unPedido())).rejects.toThrow(
      ReglaInvalidaError,
    );
    expect(cuentas.intentos).toEqual([]);
    expect(pasarela.cobros).toEqual([]);
  });

  it('con una pasarela sin tope de correo, una cuenta con uno largo paga sin indicar otro', async () => {
    const { caso, pasarela } = preparar(
      unaReservaPorPagar({ correoDeLaCuenta: `${'a'.repeat(45)}@correo.pe` }),
    );
    pasarela.largoMaximoDelCorreo = null;

    const resultado = await caso.ejecutar(7, '7K3Q9X', unPedido());

    expect(resultado.aprobado).toBe(true);
  });

  it('un código con otro formato no existe', async () => {
    const { caso } = preparar();

    await expect(caso.ejecutar(7, 'no-es', unPedido())).rejects.toThrow(
      ReservaNoEncontradaError,
    );
  });
});
