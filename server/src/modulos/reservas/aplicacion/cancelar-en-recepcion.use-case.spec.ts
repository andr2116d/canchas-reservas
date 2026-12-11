import { Monto } from '../../../compartido/dominio/monto.value-object';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { AvisosDeReservaDePrueba } from '../../../../test/reservas/dobles/puertos-de-reserva-de-prueba';
import { RegistroDeCancelacionesDePrueba } from '../../../../test/reservas/dobles/registro-de-cancelaciones-de-prueba';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import {
  CancelarEnRecepcionUseCase,
  PreverCancelacionEnRecepcionUseCase,
} from './cancelar-en-recepcion.use-case';

const TITULAR = 7;
const RECEPCIONISTA = 3;
const AHORA = new Date('2026-12-04T22:00:00Z');

function preparar() {
  const registro = new RegistroDeCancelacionesDePrueba([
    {
      codigo: '7K3Q9X',
      titularId: TITULAR,
      cliente: 'Lucía Torres',
      cancha: 'Cancha 1',
      fin: new Date('2026-12-05T01:00:00Z'),
      estado: 'CONFIRMADA',
      inicio: new Date('2026-12-05T00:00:00Z'),
      venceEn: null,
      adelanto: Monto.crear('40.00'),
      pagado: Monto.crear('40.00'),
      pagos: [],
      turnos: [
        {
          inicio: new Date('2026-12-05T00:00:00Z'),
          adelanto: Monto.crear('40.00'),
        },
      ],
      rangos: [
        { desdeHoras: 24, porcentaje: 100, ofreceCredito: true },
        { desdeHoras: 0, porcentaje: 0, ofreceCredito: false },
      ],
    },
  ]);
  const avisos = new AvisosDeReservaDePrueba();
  const reloj = new RelojDePrueba(AHORA);
  return {
    registro,
    avisos,
    prever: new PreverCancelacionEnRecepcionUseCase(registro, reloj),
    cancelar: new CancelarEnRecepcionUseCase(registro, avisos, reloj),
  };
}

describe('Cancelar desde recepción', () => {
  it('prevé con el motivo: a pedido del cliente, la regla; por una falla del local, el 100 %', async () => {
    const { prever } = preparar();

    await expect(
      prever.ejecutar('7K3Q9X', 'A_PEDIDO_DEL_CLIENTE'),
    ).resolves.toMatchObject({ totalADevolver: '0.00', retenido: '40.00' });
    await expect(
      prever.ejecutar('7K3Q9X', 'FALLA_DEL_LOCAL'),
    ).resolves.toMatchObject({ totalADevolver: '40.00', retenido: '0.00' });
  });

  it('dice qué reserva es para confirmarla: el cliente, la cancha y el turno en hora de Lima', async () => {
    const { prever } = preparar();

    const { reserva } = await prever.ejecutar('7K3Q9X', 'FALLA_DEL_LOCAL');

    expect(reserva).toEqual({
      codigo: '7K3Q9X',
      cliente: 'Lucía Torres',
      cancha: 'Cancha 1',
      fecha: '2026-12-04',
      desde: '19:00',
      hasta: '20:00',
    });
  });

  it('una reserva inexistente o un código raro responde como si no existiera', async () => {
    const { prever, cancelar } = preparar();

    await expect(prever.ejecutar('ZZZZZZ', 'FALLA_DEL_LOCAL')).rejects.toThrow(
      ReservaNoEncontradaError,
    );
    await expect(
      prever.ejecutar('7k3q9x\u0000', 'FALLA_DEL_LOCAL'),
    ).rejects.toThrow(ReservaNoEncontradaError);
    await expect(
      cancelar.ejecutar('ZZZZZZ', RECEPCIONISTA, {
        motivo: 'A_PEDIDO_DEL_CLIENTE',
        totalADevolver: '0.00',
      }),
    ).rejects.toThrow(ReservaNoEncontradaError);
  });

  it('cancela con quien la canceló, el motivo y la descripción, y avisa al titular', async () => {
    const { cancelar, registro, avisos } = preparar();

    const resultado = await cancelar.ejecutar('7K3Q9X', RECEPCIONISTA, {
      motivo: 'FALLA_DEL_LOCAL',
      descripcion: 'Se inundó la cancha con la lluvia.',
      forma: 'DINERO',
      totalADevolver: '40.00',
    });

    expect(resultado).toEqual({
      codigo: '7K3Q9X',
      estado: 'CANCELADA',
      devolucionEnDinero: '40.00',
      devolucionEnCredito: '0.00',
      devolucionPorLaPasarela: '0.00',
      devolucionAlCredito: '0.00',
      retenido: '0.00',
    });
    expect(registro.canceladas).toEqual([
      expect.objectContaining({
        canceladaPorId: RECEPCIONISTA,
        motivo: 'FALLA_DEL_LOCAL',
        descripcion: 'Se inundó la cancha con la lluvia.',
      }),
    ]);
    expect(avisos.canceladasPorElPersonal).toEqual([
      { codigo: '7K3Q9X', titularId: TITULAR },
    ]);
    expect(avisos.cancelacionesConDevolucion).toEqual([]);
  });
});
