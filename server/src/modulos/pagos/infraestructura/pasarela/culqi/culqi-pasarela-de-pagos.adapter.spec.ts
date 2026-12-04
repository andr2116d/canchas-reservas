import { Monto } from '../../../../../compartido/dominio/monto.value-object';
import { unCobroParaLaPasarela } from '../../../../../../test/pagos/fabricas/cobro-para-la-pasarela';
import {
  CARGO_APROBADO,
  unCargo,
  unClienteDeCulqi,
} from '../../../../../../test/pagos/dobles/cliente-de-culqi-de-prueba';
import { CulqiPasarelaDePagosAdapter } from './culqi-pasarela-de-pagos.adapter';

describe('CulqiPasarelaDePagosAdapter', () => {
  describe('cobrar', () => {
    it('pide el cargo en céntimos con el token, el correo, el intento y los datos antifraude', async () => {
      const { cliente, pedidos } = unClienteDeCulqi(() => CARGO_APROBADO);

      await new CulqiPasarelaDePagosAdapter(cliente).cobrar(
        unCobroParaLaPasarela({ dispositivo: 'huella-1' }),
      );

      expect(pedidos[0]).toEqual({
        metodo: 'POST',
        ruta: '/charges',
        cuerpo: {
          amount: 3000,
          currency_code: 'PEN',
          email: 'ana@correo.pe',
          source_id: 'tkn_test_1',
          capture: true,
          description: 'Reserva 7K3Q9X en La Previa',
          metadata: { intento_id: '12', reserva: '7K3Q9X' },
          antifraud_details: {
            first_name: 'Ana',
            last_name: 'Ríos',
            phone_number: '987654321',
            device_finger_print_id: 'huella-1',
          },
        },
      });
    });

    it('con la verificación del banco la envía como la pide Culqi', async () => {
      const { cliente, pedidos } = unClienteDeCulqi(() => CARGO_APROBADO);
      const autenticacion = {
        eci: '05',
        xid: 'xid',
        cavv: 'cavv',
        protocolVersion: '2.1.0',
        directoryServerTransactionId: 'ds',
      };

      await new CulqiPasarelaDePagosAdapter(cliente).cobrar(
        unCobroParaLaPasarela({ autenticacion }),
      );

      expect(pedidos[0].cuerpo?.authentication_3DS).toEqual(autenticacion);
    });

    it('un cargo aprobado de ese intento y ese monto da su código', async () => {
      const { cliente } = unClienteDeCulqi(() => CARGO_APROBADO);

      const respuesta = await new CulqiPasarelaDePagosAdapter(cliente).cobrar(
        unCobroParaLaPasarela(),
      );

      expect(respuesta).toEqual({
        aprobado: true,
        codigoDeCargo: 'chr_test_HAoMm9JRz0AOt4GI',
      });
    });

    it('un cargo creado que no cuadra con el intento no se da por bueno: se consulta después', async () => {
      const { cliente } = unClienteDeCulqi(() => ({
        estado: 201,
        cuerpo: unCargo({ amount: 1 }),
      }));

      await expect(
        new CulqiPasarelaDePagosAdapter(cliente).cobrar(
          unCobroParaLaPasarela(),
        ),
      ).rejects.toThrow();
    });

    it('si Culqi pide verificar la tarjeta, lo dice sin cobrar', async () => {
      const { cliente } = unClienteDeCulqi(() => ({
        estado: 200,
        cuerpo: {
          user_message: 'El usuario necesita autenticarse',
          action_code: 'REVIEW',
        },
      }));

      const respuesta = await new CulqiPasarelaDePagosAdapter(cliente).cobrar(
        unCobroParaLaPasarela(),
      );

      expect(respuesta).toEqual({ aprobado: false, pideAutenticacion: true });
    });

    it('una tarjeta rechazada da el mensaje de Culqi para quien paga', async () => {
      const { cliente } = unClienteDeCulqi(() => ({
        estado: 400,
        cuerpo: {
          object: 'error',
          type: 'operacion_denegada',
          decline_code: 'insufficient_funds',
          user_message: 'Su tarjeta no tiene fondos suficientes.',
        },
      }));

      const respuesta = await new CulqiPasarelaDePagosAdapter(cliente).cobrar(
        unCobroParaLaPasarela(),
      );

      expect(respuesta).toEqual({
        aprobado: false,
        mensaje: 'Su tarjeta no tiene fondos suficientes.',
      });
    });

    it('un error de Culqi sin mensaje para quien paga (token vencido, llave) se rechaza con uno propio', async () => {
      const { cliente } = unClienteDeCulqi(() => ({
        estado: 400,
        cuerpo: {
          object: 'error',
          type: 'parameter_error',
          merchant_message: 'El token expiró.',
        },
      }));

      const respuesta = await new CulqiPasarelaDePagosAdapter(cliente).cobrar(
        unCobroParaLaPasarela(),
      );

      expect(respuesta).toEqual({
        aprobado: false,
        mensaje:
          'No se pudo procesar el pago y no se cobró nada. Vuelve a ingresar los datos.',
      });
    });

    it('un error del lado de Culqi (500) no dice si cobró: se consulta después', async () => {
      const { cliente } = unClienteDeCulqi(() => ({
        estado: 503,
        cuerpo: { object: 'error' },
      }));

      await expect(
        new CulqiPasarelaDePagosAdapter(cliente).cobrar(
          unCobroParaLaPasarela(),
        ),
      ).rejects.toThrow();
    });
  });

  it('se presenta como Culqi', () => {
    expect(
      new CulqiPasarelaDePagosAdapter(
        unClienteDeCulqi(() => CARGO_APROBADO).cliente,
      ).modo,
    ).toBe('CULQI');
  });
});
