import { Monto } from '../../../../../compartido/dominio/monto.value-object';
import { unClienteDeCulqi } from '../../../../../../test/pagos/dobles/cliente-de-culqi-de-prueba';
import type { OrdenParaLaPasarela } from '../../../aplicacion/pasarela-de-pagos.port';
import { SinRespuestaDeCulqiError } from './cliente-de-culqi';
import { CulqiPasarelaDePagosAdapter } from './culqi-pasarela-de-pagos.adapter';

const QR =
  'https://niubizqr.pagoefectivo.pe/C0452680-4DDC-4B95-9BAF-3CAEA46F08B3.png';

const unaOrden = (): OrdenParaLaPasarela => ({
  intentoId: 12,
  codigoDeReserva: '7K3Q9X',
  monto: Monto.crear('30'),
  venceEn: new Date('2026-12-10T15:10:00Z'),
  pagador: {
    correo: 'ana@correo.pe',
    nombres: 'Ana',
    apellidos: 'Ríos',
    celular: '987654321',
  },
  token: '',
});

const ordenDeCulqi = (cambios: Record<string, unknown> = {}) => ({
  object: 'order',
  id: 'ord_test_Ue6ZjhJ0fJ9q2nHk',
  amount: 3000,
  state: 'pending',
  qr: QR,
  ...cambios,
});

describe('CulqiPasarelaDePagosAdapter con QR', () => {
  describe('crearOrden', () => {
    it('crea la orden confirmada en céntimos, que vence con la reserva y lleva el intento', async () => {
      const { cliente, pedidos } = unClienteDeCulqi(() => ({
        estado: 201,
        cuerpo: ordenDeCulqi(),
      }));

      const creada = await new CulqiPasarelaDePagosAdapter(cliente).crearOrden(
        unaOrden(),
      );

      expect(creada).toEqual({
        codigoDeOrden: 'ord_test_Ue6ZjhJ0fJ9q2nHk',
        qr: QR,
      });
      expect(pedidos[0]).toEqual({
        metodo: 'POST',
        ruta: '/orders',
        cuerpo: {
          amount: 3000,
          currency_code: 'PEN',
          description: 'Reserva 7K3Q9X en La Previa',
          order_number: expect.stringMatching(/^7K3Q9X-12-[0-9a-f]{8}$/),
          expiration_date: 1_796_915_400,
          client_details: {
            first_name: 'Ana',
            last_name: 'Ríos',
            email: 'ana@correo.pe',
            phone_number: '987654321',
          },
          confirm: true,
          metadata: { intento_id: '12', reserva: '7K3Q9X' },
        },
      });
    });

    it('cada orden lleva un número distinto, aunque sea del mismo intento', async () => {
      const { cliente, pedidos } = unClienteDeCulqi(() => ({
        estado: 201,
        cuerpo: ordenDeCulqi(),
      }));
      const pasarela = new CulqiPasarelaDePagosAdapter(cliente);

      await pasarela.crearOrden(unaOrden());
      await pasarela.crearOrden(unaOrden());

      const [primero, segundo] = pedidos.map(({ cuerpo }) =>
        String(cuerpo?.order_number),
      );
      expect(primero).not.toBe(segundo);
      expect(primero.length).toBeLessThanOrEqual(36);
    });

    it('si Culqi no la crea, lanza el error con su mensaje', async () => {
      const { cliente } = unClienteDeCulqi(() => ({
        estado: 400,
        cuerpo: { object: 'error', merchant_message: 'Monto inválido.' },
      }));

      await expect(
        new CulqiPasarelaDePagosAdapter(cliente).crearOrden(unaOrden()),
      ).rejects.toThrow('Culqi no creó la orden: Monto inválido.');
    });

    it('no guarda un QR que no venga de la dirección de Culqi', async () => {
      const { cliente } = unClienteDeCulqi(() => ({
        estado: 201,
        cuerpo: ordenDeCulqi({ qr: 'https://otro.sitio/qr.png' }),
      }));

      await expect(
        new CulqiPasarelaDePagosAdapter(cliente).crearOrden(unaOrden()),
      ).rejects.toThrow('Culqi no dio el QR de la orden.');
    });
  });

  describe('consultarOrden', () => {
    it.each([
      ['created', 'PENDIENTE'],
      ['pending', 'PENDIENTE'],
      ['paid', 'PAGADA'],
      ['expired', 'VENCIDA'],
      ['deleted', 'VENCIDA'],
    ])('una orden %s está %s', async (state, estado) => {
      const { cliente, pedidos } = unClienteDeCulqi(() => ({
        estado: 200,
        cuerpo: ordenDeCulqi({ state }),
      }));

      await expect(
        new CulqiPasarelaDePagosAdapter(cliente).consultarOrden(
          'ord_test_Ue6ZjhJ0fJ9q2nHk',
        ),
      ).resolves.toBe(estado);
      expect(pedidos[0]).toEqual({
        metodo: 'GET',
        ruta: '/orders/ord_test_Ue6ZjhJ0fJ9q2nHk',
      });
    });

    it('un estado desconocido o sin respuesta no se da por resuelto', async () => {
      const desconocido = unClienteDeCulqi(() => ({
        estado: 200,
        cuerpo: ordenDeCulqi({ state: 'otro' }),
      }));
      const sinRespuesta = unClienteDeCulqi(
        () => new SinRespuestaDeCulqiError(),
      );

      await expect(
        new CulqiPasarelaDePagosAdapter(desconocido.cliente).consultarOrden(
          'ord_test_Ue6ZjhJ0fJ9q2nHk',
        ),
      ).rejects.toThrow();
      await expect(
        new CulqiPasarelaDePagosAdapter(sinRespuesta.cliente).consultarOrden(
          'ord_test_Ue6ZjhJ0fJ9q2nHk',
        ),
      ).rejects.toThrow(SinRespuestaDeCulqiError);
    });

    it('no consulta un código que no es de una orden de Culqi', async () => {
      const { cliente, pedidos } = unClienteDeCulqi(() => ({
        estado: 200,
        cuerpo: ordenDeCulqi(),
      }));

      await expect(
        new CulqiPasarelaDePagosAdapter(cliente).consultarOrden('../charges'),
      ).rejects.toThrow('El código no es de una orden de Culqi.');
      expect(pedidos).toEqual([]);
    });
  });
});
