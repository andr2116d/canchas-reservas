import { Monto } from '../../../../../compartido/dominio/monto.value-object';
import { unCobroParaLaPasarela } from '../../../../../../test/pagos/fabricas/cobro-para-la-pasarela';
import {
  CARGO_APROBADO,
  unCargo,
  unClienteDeCulqi,
} from '../../../../../../test/pagos/dobles/cliente-de-culqi-de-prueba';
import { CulqiPasarelaDePagosAdapter } from './culqi-pasarela-de-pagos.adapter';

const DESDE = new Date('2026-12-10T15:00:00Z');
const SIN_RESPUESTA = {
  intentoId: 12,
  codigoDeReserva: '7K3Q9X',
  monto: Monto.crear('30'),
  desde: DESDE,
};
const minutosDespues = (minutos: number) =>
  new Date(DESDE.getTime() + minutos * 60_000);

describe('CulqiPasarelaDePagosAdapter', () => {
  describe('consultar', () => {
    const lista = (cargos: unknown[], siguiente: string | null = null) => ({
      estado: 200,
      cuerpo: {
        data: cargos,
        paging: {
          cursors: siguiente ? { after: siguiente } : {},
          next: siguiente,
        },
      },
    });

    it('busca los cargos desde un minuto antes de que empezara el cobro hasta ahora', async () => {
      const { cliente, pedidos } = unClienteDeCulqi(() => lista([unCargo()]));

      await new CulqiPasarelaDePagosAdapter(cliente).consultar({
        ...SIN_RESPUESTA,
        ahora: minutosDespues(3),
      });

      expect(pedidos[0]).toEqual({
        metodo: 'GET',
        ruta: `/charges?creation_date_from=${DESDE.getTime() - 60_000}&creation_date_to=${minutosDespues(3).getTime()}&limit=100`,
      });
    });

    it('encuentra el cargo aprobado del intento, aunque haya uno rechazado antes (verificación)', async () => {
      const { cliente } = unClienteDeCulqi(() =>
        lista([
          unCargo({
            id: 'chr_test_otro',
            metadata: { intento_id: '13', reserva: '7K3Q9X' },
          }),
          unCargo({
            id: 'chr_test_rechazo',
            outcome: { type: 'operacion_denegada' },
          }),
          unCargo(),
        ]),
      );

      const respuesta = await new CulqiPasarelaDePagosAdapter(
        cliente,
      ).consultar({
        ...SIN_RESPUESTA,
        ahora: minutosDespues(3),
      });

      expect(respuesta).toEqual({
        aprobado: true,
        codigoDeCargo: 'chr_test_HAoMm9JRz0AOt4GI',
      });
    });

    it('sigue las páginas hasta encontrarlo', async () => {
      const { cliente, pedidos } = unClienteDeCulqi((pedido) =>
        pedido.ruta.includes('after=')
          ? lista([unCargo()])
          : lista([], 'chr_test_cursor1'),
      );

      const respuesta = await new CulqiPasarelaDePagosAdapter(
        cliente,
      ).consultar({
        ...SIN_RESPUESTA,
        ahora: minutosDespues(3),
      });

      expect(respuesta.aprobado).toBe(true);
      expect(pedidos[1].ruta).toContain('&after=chr_test_cursor1');
    });

    it('un cargo de otra reserva con el mismo número de intento (otro ambiente) no cuenta', async () => {
      const { cliente } = unClienteDeCulqi(() =>
        lista([unCargo({ metadata: { intento_id: '12', reserva: 'OTRA01' } })]),
      );

      await expect(
        new CulqiPasarelaDePagosAdapter(cliente).consultar({
          ...SIN_RESPUESTA,
          ahora: minutosDespues(3),
        }),
      ).rejects.toThrow();
    });

    it('sin cargo aprobado antes de 10 minutos todavía no se sabe: espera la próxima vuelta', async () => {
      const { cliente } = unClienteDeCulqi(() => lista([]));

      await expect(
        new CulqiPasarelaDePagosAdapter(cliente).consultar({
          ...SIN_RESPUESTA,
          ahora: minutosDespues(9),
        }),
      ).rejects.toThrow();
    });

    it('sin cargo aprobado a los 10 minutos ya no puede cobrarse (el token venció): rechazado', async () => {
      const { cliente } = unClienteDeCulqi(() => lista([]));

      const respuesta = await new CulqiPasarelaDePagosAdapter(
        cliente,
      ).consultar({
        ...SIN_RESPUESTA,
        ahora: minutosDespues(10),
      });

      expect(respuesta).toEqual({
        aprobado: false,
        mensaje: 'El pago no se completó. No se cobró nada.',
      });
    });

    it('si Culqi no responde a la consulta, lo deja para después', async () => {
      const { cliente } = unClienteDeCulqi(() => new Error('sin conexión'));

      await expect(
        new CulqiPasarelaDePagosAdapter(cliente).consultar({
          ...SIN_RESPUESTA,
          ahora: minutosDespues(30),
        }),
      ).rejects.toThrow();
    });
  });
});
