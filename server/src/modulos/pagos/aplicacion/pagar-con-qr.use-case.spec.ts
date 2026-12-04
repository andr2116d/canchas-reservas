import { Monto } from '../../../compartido/dominio/monto.value-object';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import {
  CuentasDePagoEnMemoria,
  unaReservaPorPagar,
} from '../../../../test/pagos/dobles/cuentas-de-pago-en-memoria';
import { OrdenesConQrEnMemoria } from '../../../../test/pagos/dobles/ordenes-con-qr-en-memoria';
import {
  AvisosDePagoDePrueba,
  PasarelaDePrueba,
} from '../../../../test/pagos/dobles/pasarela-de-prueba';
import type { PedidoDePago } from '../dominio/apertura-del-cobro';
import { PagarReservaUseCase } from './pagar-reserva.use-case';
import { VerificarQrUseCase } from './verificar-qr.use-case';

const VERSION = '2026-11-24';
const AHORA = new Date('2026-12-10T15:00:00Z');

const conQr = (cambios: Partial<PedidoDePago> = {}): PedidoDePago => ({
  objetivo: 'ADELANTO',
  medio: 'BILLETERA',
  monto: '30',
  token: '',
  aceptaCondiciones: true,
  versionDeCondiciones: VERSION,
  ...cambios,
});

function preparar() {
  const reserva = unaReservaPorPagar();
  const cuentas = new CuentasDePagoEnMemoria([reserva]);
  const ordenes = new OrdenesConQrEnMemoria(cuentas);
  const pasarela = new PasarelaDePrueba();
  const avisos = new AvisosDePagoDePrueba();
  const reloj = new RelojDePrueba(AHORA);
  const dependencias = { cuentas, ordenes, pasarela, avisos, reloj };
  return {
    pagar: new PagarReservaUseCase({ ...dependencias, version: VERSION }),
    verificar: new VerificarQrUseCase(dependencias),
    ...dependencias,
    reserva,
  };
}

describe('Pagar con QR', () => {
  it('crea la orden que vence con la reserva, la guarda y espera que se escanee', async () => {
    const { pagar, pasarela, ordenes } = preparar();

    const resultado = await pagar.ejecutar(7, '7K3Q9X', conQr());

    expect(resultado).toEqual({
      codigo: '7K3Q9X',
      estado: 'PENDIENTE_DE_PAGO',
      aprobado: false,
      mensaje: null,
      pideAutenticacion: false,
      esperaQr: true,
    });
    expect(pasarela.ordenes[0]).toMatchObject({
      intentoId: 1,
      codigoDeReserva: '7K3Q9X',
      monto: Monto.crear('30'),
      venceEn: new Date('2026-12-10T15:10:00Z'),
      pagador: { correo: 'ana@correo.pe', nombres: 'Ana' },
    });
    expect(await ordenes.deLaReserva(7, '7K3Q9X')).toMatchObject({
      codigoDeOrden: 'ord_test_1',
      qr: 'https://niubizqr.pagoefectivo.pe/1.png',
    });
  });

  it('si la pasarela no crea la orden, no cobra nada y se puede volver a intentar', async () => {
    const { pagar, pasarela, ordenes } = preparar();
    pasarela.ordenCreada = 'FALLA';

    const resultado = await pagar.ejecutar(7, '7K3Q9X', conQr());

    expect(resultado).toMatchObject({
      estado: 'PENDIENTE_DE_PAGO',
      aprobado: false,
      mensaje:
        'No se pudo generar el QR. No se cobró nada: vuelve a intentarlo o paga con tarjeta o Yape.',
    });
    expect(await ordenes.enCurso()).toEqual([]);
  });

  describe('al verificar', () => {
    it('un QR pagado guarda el pago con QR, confirma la reserva y avisa', async () => {
      const { pagar, verificar, pasarela, avisos, reserva } = preparar();
      await pagar.ejecutar(7, '7K3Q9X', conQr());
      pasarela.estadoDeLaOrden = 'PAGADA';

      const resultado = await verificar.deLaReserva(7, '7K3Q9X');

      expect(resultado).toMatchObject({
        estado: 'CONFIRMADA',
        aprobado: true,
        esperaQr: false,
      });
      expect(reserva.pagos).toEqual([
        { concepto: 'ADELANTO', monto: Monto.crear('30'), metodo: 'BILLETERA' },
      ]);
      expect(avisos.enviados).toEqual(['pagada 7K3Q9X 7']);
    });

    it('un QR sin pagar sigue esperando', async () => {
      const { pagar, verificar } = preparar();
      await pagar.ejecutar(7, '7K3Q9X', conQr());

      await expect(verificar.deLaReserva(7, '7K3Q9X')).resolves.toMatchObject({
        estado: 'PENDIENTE_DE_PAGO',
        esperaQr: true,
      });
    });

    it('un QR vencido se rechaza sin cobrar nada', async () => {
      const { pagar, verificar, pasarela } = preparar();
      await pagar.ejecutar(7, '7K3Q9X', conQr());
      pasarela.estadoDeLaOrden = 'VENCIDA';

      await expect(verificar.deLaReserva(7, '7K3Q9X')).resolves.toMatchObject({
        aprobado: false,
        esperaQr: false,
        mensaje: 'El QR venció sin pagarse. No se cobró nada.',
      });
    });

    it('si la pasarela no responde, el QR sigue esperando', async () => {
      const { pagar, verificar, pasarela } = preparar();
      await pagar.ejecutar(7, '7K3Q9X', conQr());
      pasarela.estadoDeLaOrden = 'SIN_RESPUESTA';

      await expect(verificar.deLaReserva(7, '7K3Q9X')).resolves.toMatchObject({
        esperaQr: true,
      });
    });

    it('sin un QR en curso dice en qué quedó la reserva', async () => {
      const { verificar } = preparar();

      await expect(verificar.deLaReserva(7, '7K3Q9X')).resolves.toEqual({
        codigo: '7K3Q9X',
        estado: 'PENDIENTE_DE_PAGO',
        aprobado: false,
        mensaje: null,
        pideAutenticacion: false,
        esperaQr: false,
      });
    });
  });

  describe('en cada vuelta', () => {
    it('resuelve los QR pagados, deja los que esperan y da por vencido el que pasó 15 minutos de su plazo', async () => {
      const { pagar, verificar, pasarela, reloj, cuentas } = preparar();
      await pagar.ejecutar(7, '7K3Q9X', conQr());

      expect(await verificar.enCurso()).toBe(0);
      reloj.avanzarMinutos(25.02);
      expect(await verificar.enCurso()).toBe(1);

      expect(cuentas.intentos[0]).toMatchObject({
        estado: 'RECHAZADO',
        mensaje: 'El QR venció sin pagarse. No se cobró nada.',
      });
      expect(pasarela.estadoDeLaOrden).toBe('PENDIENTE');
    });

    it('un cobro con QR que se quedó sin orden se rechaza pasados 2 minutos', async () => {
      const { pagar, verificar, pasarela, reloj, cuentas } = preparar();
      // La pasarela nunca responde: el cobro queda en curso sin orden.
      pasarela.crearOrden = () => new Promise(() => undefined);
      void pagar.ejecutar(7, '7K3Q9X', conQr());
      await new Promise((listo) => setImmediate(listo));

      reloj.avanzarMinutos(2.02);
      expect(await verificar.enCurso()).toBe(1);
      expect(cuentas.intentos[0].mensaje).toBe(
        'No se pudo generar el QR. No se cobró nada: vuelve a intentarlo o paga con tarjeta o Yape.',
      );
    });
  });

  it('el aviso de la pasarela verifica solo su orden', async () => {
    const { pagar, verificar, pasarela, reserva } = preparar();
    await pagar.ejecutar(7, '7K3Q9X', conQr());
    pasarela.estadoDeLaOrden = 'PAGADA';

    await verificar.deLaOrden('ord_test_otra');
    expect(reserva.pagos).toEqual([]);
    await verificar.deLaOrden('ord_test_1');
    expect(reserva.pagos).toHaveLength(1);
  });
});
