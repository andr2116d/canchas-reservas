import { Monto } from '../../../compartido/dominio/monto.value-object';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import {
  enLima,
  JUGADOR,
  prepararReservas,
  unPedido,
} from '../../../../test/reservas/fabricas/local-de-reservas';
import { ReservaNoEncontradaError } from '../dominio/reserva-no-encontrada.error';
import { ConsultarMiReservaUseCase } from './consultar-mi-reserva.use-case';

async function conUnaReservaSeparada() {
  const local = prepararReservas({ codigos: ['7K3Q9X'] });
  await local.reservar.ejecutar(unPedido());
  const reloj = new RelojDePrueba(enLima('2026-11-27', '10:05'));
  const consultar = new ConsultarMiReservaUseCase(local.reservas, reloj);
  return { consultar, reloj, guardada: local.reservas.reservas[0] };
}

describe('Consultar la reserva propia', () => {
  it('muestra el turno, los montos, cuándo vence y la hora del server para medir lo que falta', async () => {
    const { consultar } = await conUnaReservaSeparada();

    const reserva = await consultar.ejecutar(JUGADOR, '7K3Q9X');

    expect(reserva).toMatchObject({
      codigo: '7K3Q9X',
      estado: 'PENDIENTE_DE_PAGO',
      cancha: { nombre: 'Cancha 1', tipo: 'FUTBOL_5', tieneIluminacion: true },
      fecha: '2026-11-28',
      desde: '19:00',
      hasta: '20:00',
      precio: '80.00',
      adelanto: '40.00',
      porcentajeDeAdelanto: 50,
      venceEn: enLima('2026-11-27', '10:15'),
      ahora: enLima('2026-11-27', '10:05'),
      plazos: [{ hasta: enLima('2026-11-28', '19:00'), porcentaje: 100 }],
    });
  });

  it('una pendiente de pago que ya venció se muestra expirada', async () => {
    const { consultar, reloj } = await conUnaReservaSeparada();
    reloj.avanzarMinutos(10);

    const reserva = await consultar.ejecutar(JUGADOR, '7K3Q9X');

    expect(reserva.estado).toBe('EXPIRADA');
  });

  it('una reserva ajena o inexistente responde como si no existiera', async () => {
    const { consultar } = await conUnaReservaSeparada();

    await expect(consultar.ejecutar(99, '7K3Q9X')).rejects.toThrow(
      ReservaNoEncontradaError,
    );
    await expect(consultar.ejecutar(JUGADOR, 'ZZZZZZ')).rejects.toThrow(
      ReservaNoEncontradaError,
    );
    await expect(consultar.ejecutar(JUGADOR, '7k3q9x\u0000')).rejects.toThrow(
      ReservaNoEncontradaError,
    );
  });

  it('suma lo pagado, con cada pago, y calcula el saldo sin contar el material', async () => {
    const { consultar, guardada } = await conUnaReservaSeparada();
    const registradoEn = enLima('2026-11-27', '10:07');
    guardada.estado = 'CONFIRMADA';
    guardada.pagos = [
      {
        concepto: 'ADELANTO',
        monto: Monto.crear('40.00'),
        metodo: 'YAPE',
        registradoEn,
      },
      {
        concepto: 'MATERIAL',
        monto: Monto.crear('35.00'),
        metodo: 'EFECTIVO',
        registradoEn,
      },
    ];

    const reserva = await consultar.ejecutar(JUGADOR, '7K3Q9X');

    expect(reserva.pagos).toEqual([
      {
        concepto: 'ADELANTO',
        monto: '40.00',
        metodo: 'YAPE',
        fecha: registradoEn,
      },
      {
        concepto: 'MATERIAL',
        monto: '35.00',
        metodo: 'EFECTIVO',
        fecha: registradoEn,
      },
    ]);
    expect(reserva).toMatchObject({ pagado: '40.00', saldo: '40.00' });
  });

  it('muestra el cargo por material con su detalle y si falta pagarlo', async () => {
    const { consultar, guardada } = await conUnaReservaSeparada();
    guardada.cargoPorMaterial = {
      total: Monto.crear('35.00'),
      estado: 'PENDIENTE',
      decision: 'ACEPTADO',
      materiales: [
        {
          nombre: 'Balón',
          unidadesConCargo: 1,
          precioPorUnidad: Monto.crear('35.00'),
          subtotal: Monto.crear('35.00'),
        },
      ],
    };

    const reserva = await consultar.ejecutar(JUGADOR, '7K3Q9X');

    expect(reserva.cargoPorMaterial).toEqual({
      total: '35.00',
      estado: 'POR_PAGAR',
      materiales: [
        {
          nombre: 'Balón',
          unidades: 1,
          precioPorUnidad: '35.00',
          subtotal: '35.00',
        },
      ],
    });
  });

  it.each([
    ['COBRADO', 'ACEPTADO', 'PAGADO'],
    ['PENDIENTE', 'RECHAZADO', 'NO_ACEPTADO'],
  ] as const)(
    'un cargo %s y %s se ve %s',
    async (estado, decision, esperado) => {
      const { consultar, guardada } = await conUnaReservaSeparada();
      guardada.cargoPorMaterial = {
        total: Monto.crear('10.00'),
        estado,
        decision,
        materiales: [],
      };

      const reserva = await consultar.ejecutar(JUGADOR, '7K3Q9X');

      expect(reserva.cargoPorMaterial?.estado).toBe(esperado);
    },
  );

  it('sin cargo por material no lo muestra', async () => {
    const { consultar, guardada } = await conUnaReservaSeparada();
    guardada.cargoPorMaterial = {
      total: Monto.desdeCentimos(0),
      estado: 'SIN_CARGO',
      decision: null,
      materiales: [],
    };

    const reserva = await consultar.ejecutar(JUGADOR, '7K3Q9X');

    expect(reserva.cargoPorMaterial).toBeNull();
  });

  it('una ausencia dice cuánto se retuvo y cuánto le corresponde devolver', async () => {
    const { consultar, guardada } = await conUnaReservaSeparada();
    guardada.estado = 'AUSENTE';
    guardada.pagos = [
      {
        concepto: 'ADELANTO',
        monto: Monto.crear('40.00'),
        metodo: 'YAPE',
        registradoEn: enLima('2026-11-27', '10:07'),
      },
      {
        concepto: 'SALDO',
        monto: Monto.crear('40.00'),
        metodo: 'EFECTIVO',
        registradoEn: enLima('2026-11-27', '10:08'),
      },
    ];

    const reserva = await consultar.ejecutar(JUGADOR, '7K3Q9X');

    expect(reserva.ausencia).toEqual({
      retenido: '40.00',
      porDevolver: '40.00',
    });
  });

  it('una reserva que no es ausente no trae cuentas de ausencia', async () => {
    const { consultar } = await conUnaReservaSeparada();

    expect((await consultar.ejecutar(JUGADOR, '7K3Q9X')).ausencia).toBeNull();
  });

  it('da las acciones que permite su estado', async () => {
    const { consultar } = await conUnaReservaSeparada();

    expect((await consultar.ejecutar(JUGADOR, '7K3Q9X')).acciones).toEqual([
      'PAGAR_ADELANTO',
      'CANCELAR',
    ]);
  });

  it('una reserva cancelada no muestra la regla de cancelación ni acciones', async () => {
    const { consultar, guardada } = await conUnaReservaSeparada();
    guardada.estado = 'CANCELADA';

    const reserva = await consultar.ejecutar(JUGADOR, '7K3Q9X');

    expect(reserva).toMatchObject({ plazos: [], acciones: [] });
  });

  it('dice cuándo cambia sola: el vencimiento, un plazo de la regla, el inicio o el fin del turno', async () => {
    const { consultar, reloj, guardada } = await conUnaReservaSeparada();

    expect((await consultar.ejecutar(JUGADOR, '7K3Q9X')).proximoCambio).toEqual(
      enLima('2026-11-27', '10:15'),
    );

    guardada.estado = 'CONFIRMADA';
    expect((await consultar.ejecutar(JUGADOR, '7K3Q9X')).proximoCambio).toEqual(
      enLima('2026-11-28', '19:00'),
    );

    reloj.avanzarMinutos(36 * 60);
    expect(
      (await consultar.ejecutar(JUGADOR, '7K3Q9X')).proximoCambio,
    ).toBeNull();
  });

  it('una cancelada muestra cuándo se canceló, lo retenido y la compensación pendiente', async () => {
    const { consultar, guardada } = await conUnaReservaSeparada();
    const canceladaEn = enLima('2026-11-27', '10:08');
    guardada.estado = 'CANCELADA';
    guardada.cancelacion = {
      canceladaEn,
      devolucionEnDinero: Monto.desdeCentimos(0),
      devolucionEnCredito: Monto.crear('40.00'),
      retenido: Monto.desdeCentimos(0),
    };

    const reserva = await consultar.ejecutar(JUGADOR, '7K3Q9X');

    expect(reserva.cancelacion).toEqual({
      canceladaEn,
      retenido: '0.00',
      compensacion: { forma: 'CREDITO', importe: '40.00', estado: 'PENDIENTE' },
    });
  });

  it('una cancelada sin nada que devolver no tiene compensación', async () => {
    const { consultar, guardada } = await conUnaReservaSeparada();
    guardada.estado = 'CANCELADA';
    guardada.cancelacion = {
      canceladaEn: enLima('2026-11-27', '10:08'),
      devolucionEnDinero: Monto.desdeCentimos(0),
      devolucionEnCredito: Monto.desdeCentimos(0),
      retenido: Monto.desdeCentimos(0),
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
