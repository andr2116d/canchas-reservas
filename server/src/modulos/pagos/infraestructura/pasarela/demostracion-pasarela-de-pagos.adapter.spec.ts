import { Monto } from '../../../../compartido/dominio/monto.value-object';
import {
  DemostracionPasarelaDePagosAdapter,
  TOKEN_APROBADO,
  TOKEN_RECHAZADO,
} from './demostracion-pasarela-de-pagos.adapter';

const unCobro = (token: string) => ({
  intentoId: 12,
  codigoDeReserva: '7K3Q9X',
  monto: Monto.crear('30'),
  medio: 'TARJETA' as const,
  token,
  pagador: {
    correo: 'ana@correo.pe',
    nombres: 'Ana',
    apellidos: 'Ríos',
    celular: '987654321',
  },
});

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
});
