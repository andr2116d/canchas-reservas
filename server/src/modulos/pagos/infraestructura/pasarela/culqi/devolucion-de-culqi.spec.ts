import { Monto } from '../../../../../compartido/dominio/monto.value-object';
import { unCobroParaLaPasarela } from '../../../../../../test/pagos/fabricas/cobro-para-la-pasarela';
import {
  CARGO_APROBADO,
  unCargo,
  unClienteDeCulqi,
} from '../../../../../../test/pagos/dobles/cliente-de-culqi-de-prueba';
import { CulqiPasarelaDePagosAdapter } from './culqi-pasarela-de-pagos.adapter';

describe('CulqiPasarelaDePagosAdapter', () => {
  describe('devolver', () => {
    it('pide la devolución en céntimos del cargo y da su código', async () => {
      const { cliente, pedidos } = unClienteDeCulqi(() => ({
        estado: 201,
        cuerpo: {
          object: 'refund',
          id: 'ref_test_U6zUTfIR7I2ubuFS',
          charge_id: 'chr_test_HAoMm9JRz0AOt4GI',
          amount: 3000,
        },
      }));

      const devuelta = await new CulqiPasarelaDePagosAdapter(cliente).devolver({
        codigoDeCargo: 'chr_test_HAoMm9JRz0AOt4GI',
        monto: Monto.crear('30'),
      });

      expect(devuelta).toEqual({
        codigoDeDevolucion: 'ref_test_U6zUTfIR7I2ubuFS',
      });
      expect(pedidos[0]).toEqual({
        metodo: 'POST',
        ruta: '/refunds',
        cuerpo: {
          amount: 3000,
          charge_id: 'chr_test_HAoMm9JRz0AOt4GI',
          reason: 'solicitud_comprador',
        },
      });
    });

    it('si el cargo ya se devolvió entero por ese monto (respuesta perdida), toma esa devolución', async () => {
      const { cliente } = unClienteDeCulqi((pedido) => {
        if (pedido.metodo === 'POST')
          return {
            estado: 400,
            cuerpo: {
              object: 'error',
              type: 'parameter_error',
              param: 'charge_id',
            },
          };
        if (pedido.ruta.startsWith('/charges/'))
          return {
            estado: 200,
            cuerpo: unCargo({
              amount: 3000,
              amount_refunded: 3000,
              current_amount: 0,
            }),
          };
        return {
          estado: 200,
          cuerpo: {
            data: [
              { id: 'ref_test_otro', charge_id: 'chr_test_otro', amount: 3000 },
              {
                id: 'ref_test_suya',
                charge_id: 'chr_test_HAoMm9JRz0AOt4GI',
                amount: 3000,
              },
            ],
            paging: { cursors: {}, next: null },
          },
        };
      });

      const devuelta = await new CulqiPasarelaDePagosAdapter(cliente).devolver({
        codigoDeCargo: 'chr_test_HAoMm9JRz0AOt4GI',
        monto: Monto.crear('30'),
      });

      expect(devuelta).toEqual({ codigoDeDevolucion: 'ref_test_suya' });
    });

    it('un rechazo de Culqi lanza el error con su motivo para reintentar después', async () => {
      const { cliente } = unClienteDeCulqi((pedido) =>
        pedido.metodo === 'POST'
          ? {
              estado: 400,
              cuerpo: {
                object: 'error',
                type: 'parameter_error',
                merchant_message: 'Monto inválido.',
              },
            }
          : {
              estado: 200,
              cuerpo: unCargo({ amount_refunded: 0, current_amount: 3000 }),
            },
      );

      await expect(
        new CulqiPasarelaDePagosAdapter(cliente).devolver({
          codigoDeCargo: 'chr_test_HAoMm9JRz0AOt4GI',
          monto: Monto.crear('30'),
        }),
      ).rejects.toThrow('Monto inválido.');
    });

    it('no acepta un código de cargo que no es de Culqi', async () => {
      const { cliente, pedidos } = unClienteDeCulqi(() => CARGO_APROBADO);

      await expect(
        new CulqiPasarelaDePagosAdapter(cliente).devolver({
          codigoDeCargo: '../tokens',
          monto: Monto.crear('30'),
        }),
      ).rejects.toThrow();
      expect(pedidos).toEqual([]);
    });
  });
});
