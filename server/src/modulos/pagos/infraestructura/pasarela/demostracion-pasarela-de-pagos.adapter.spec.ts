import { Monto } from '../../../../compartido/dominio/monto.value-object';
import { unCobroParaLaPasarela } from '../../../../../test/pagos/fabricas/cobro-para-la-pasarela';
import {
  DemostracionPasarelaDePagosAdapter,
  TOKEN_APROBADO,
  TOKEN_RECHAZADO,
} from './demostracion-pasarela-de-pagos.adapter';

const unCobro = (token: string) => unCobroParaLaPasarela({ token });

describe('DemostracionPasarelaDePagosAdapter', () => {
  const pasarela = new DemostracionPasarelaDePagosAdapter();

  it('se presenta como demostración: no cobra dinero', () => {
    expect(pasarela.modo).toBe('DEMOSTRACION');
  });

  it('aprueba el pago de prueba con un código propio de la demostración', async () => {
    await expect(pasarela.cobrar(unCobro(TOKEN_APROBADO))).resolves.toEqual({
      aprobado: true,
      codigoDeCargo: 'demo_12',
    });
  });

  it('rechaza el pago de prueba que se pidió rechazar', async () => {
    await expect(pasarela.cobrar(unCobro(TOKEN_RECHAZADO))).resolves.toEqual({
      aprobado: false,
      mensaje: 'Pago de prueba rechazado. No se cobró nada.',
    });
  });

  it('rechaza cualquier otro token: nunca aprueba un pago real', async () => {
    await expect(pasarela.cobrar(unCobro('tkn_live_123'))).resolves.toEqual({
      aprobado: false,
      mensaje: 'Pago de prueba rechazado. No se cobró nada.',
    });
  });

  it('un cobro sin respuesta se da por no hecho', async () => {
    await expect(pasarela.consultar()).resolves.toEqual({
      aprobado: false,
      mensaje: 'El pago no se completó. No se cobró nada.',
    });
  });

  it('simula la devolución de un cargo de prueba', async () => {
    await expect(
      pasarela.devolver({ codigoDeCargo: 'demo_12', monto: Monto.crear('30') }),
    ).resolves.toEqual({ codigoDeDevolucion: 'demo_dev_demo_12' });
  });

  describe('con QR', () => {
    const unaOrden = (token: string) => ({
      ...unCobroParaLaPasarela({ token }),
      venceEn: new Date('2026-12-10T15:10:00Z'),
    });

    it('el QR de prueba aprobado se da por pagado al consultarlo', async () => {
      const { codigoDeOrden, qr } = await pasarela.crearOrden(
        unaOrden(TOKEN_APROBADO),
      );

      expect(qr).toBe('demostracion');
      await expect(pasarela.consultarOrden(codigoDeOrden)).resolves.toBe(
        'PAGADA',
      );
    });

    it('el QR de prueba que se pidió rechazar vence sin pagarse', async () => {
      const { codigoDeOrden } = await pasarela.crearOrden(
        unaOrden(TOKEN_RECHAZADO),
      );

      await expect(pasarela.consultarOrden(codigoDeOrden)).resolves.toBe(
        'VENCIDA',
      );
    });

    it('la imagen dice que es un QR de demostración, que no se puede pagar', async () => {
      const imagen = await pasarela.imagenDelQr('demostracion');

      expect(imagen.tipo).toBe('image/svg+xml');
      expect(imagen.contenido.toString()).toContain('QR de demostración');
    });
  });
});
