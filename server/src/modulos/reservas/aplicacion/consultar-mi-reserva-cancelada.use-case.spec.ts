import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  conUnaReservaSeparada,
  enLima,
  JUGADOR,
} from '../../../../test/reservas/fabricas/local-de-reservas';

describe('Consultar la reserva propia cancelada', () => {
  it('una reserva cancelada no muestra la regla de cancelación ni acciones', async () => {
    const { consultar, guardada } = await conUnaReservaSeparada();
    guardada.estado = 'CANCELADA';

    const reserva = await consultar.ejecutar(JUGADOR, '7K3Q9X');

    expect(reserva).toMatchObject({ plazos: [], acciones: [] });
  });

  it('una cancelada muestra cuándo se canceló, lo retenido y la compensación pendiente', async () => {
    const { consultar, guardada } = await conUnaReservaSeparada();
    const canceladaEn = enLima('2026-11-27', '10:08');
    guardada.estado = 'CANCELADA';
    guardada.cancelacion = {
      canceladaEn,
      devolucionEnDinero: Monto.desdeCentimos(0),
      devolucionEnCredito: Monto.crear('40.00'),
      devolucionPorLaPasarela: Monto.desdeCentimos(0),
      devolucionAlCredito: Monto.desdeCentimos(0),
      retenido: Monto.desdeCentimos(0),
      entregado: Monto.desdeCentimos(0),
      creditoHabilitado: false,
    };

    const reserva = await consultar.ejecutar(JUGADOR, '7K3Q9X');

    expect(reserva.cancelacion).toEqual({
      canceladaEn,
      retenido: '0.00',
      devueltoASusMedios: '0.00',
      devueltoAlCredito: '0.00',
      compensacion: {
        forma: 'CREDITO',
        importe: '40.00',
        entregado: '0.00',
        pendiente: '40.00',
        estado: 'PENDIENTE',
      },
    });
  });

  it('la compensación dice cuánto se entregó y su estado; el crédito, si ya se habilitó', async () => {
    const { consultar, guardada } = await conUnaReservaSeparada();
    guardada.estado = 'CANCELADA';
    const cancelacion = {
      canceladaEn: enLima('2026-11-27', '10:08'),
      devolucionEnDinero: Monto.crear('40.00'),
      devolucionEnCredito: Monto.desdeCentimos(0),
      devolucionPorLaPasarela: Monto.desdeCentimos(0),
      devolucionAlCredito: Monto.desdeCentimos(0),
      retenido: Monto.desdeCentimos(0),
      entregado: Monto.crear('15.00'),
      creditoHabilitado: false,
    };
    guardada.cancelacion = cancelacion;

    expect(
      (await consultar.ejecutar(JUGADOR, '7K3Q9X')).cancelacion?.compensacion,
    ).toEqual({
      forma: 'DINERO',
      importe: '40.00',
      entregado: '15.00',
      pendiente: '25.00',
      estado: 'PARCIAL',
    });

    guardada.cancelacion = {
      ...cancelacion,
      devolucionEnDinero: Monto.desdeCentimos(0),
      devolucionEnCredito: Monto.crear('40.00'),
      devolucionPorLaPasarela: Monto.desdeCentimos(0),
      devolucionAlCredito: Monto.desdeCentimos(0),
      entregado: Monto.desdeCentimos(0),
      creditoHabilitado: true,
    };
    expect(
      (await consultar.ejecutar(JUGADOR, '7K3Q9X')).cancelacion?.compensacion
        ?.estado,
    ).toBe('HABILITADO');
  });

  it('una cancelada sin nada que devolver no tiene compensación', async () => {
    const { consultar, guardada } = await conUnaReservaSeparada();
    guardada.estado = 'CANCELADA';
    guardada.cancelacion = {
      canceladaEn: enLima('2026-11-27', '10:08'),
      devolucionEnDinero: Monto.desdeCentimos(0),
      devolucionEnCredito: Monto.desdeCentimos(0),
      devolucionPorLaPasarela: Monto.desdeCentimos(0),
      devolucionAlCredito: Monto.desdeCentimos(0),
      retenido: Monto.desdeCentimos(0),
      entregado: Monto.desdeCentimos(0),
      creditoHabilitado: false,
    };

    expect(
      (await consultar.ejecutar(JUGADOR, '7K3Q9X')).cancelacion?.compensacion,
    ).toBeNull();
  });

  it('una reserva sin cancelar no trae cancelación', async () => {
    const { consultar } = await conUnaReservaSeparada();

    expect(
      (await consultar.ejecutar(JUGADOR, '7K3Q9X')).cancelacion,
    ).toBeNull();
  });

  it.each(['CANCELADA', 'EXPIRADA', 'AUSENTE'] as const)(
    'una reserva %s no tiene saldo que cobrar',
    async (estado) => {
      const { consultar, guardada } = await conUnaReservaSeparada();
      guardada.estado = estado;

      expect((await consultar.ejecutar(JUGADOR, '7K3Q9X')).saldo).toBeNull();
    },
  );
});
