import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  conUnaReservaSeparada,
  enLima,
  JUGADOR,
} from '../../../../test/reservas/fabricas/local-de-reservas';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';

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

  it('dice el redondeo a favor del jugador de un pago en efectivo', async () => {
    const { consultar, guardada } = await conUnaReservaSeparada();
    guardada.estado = 'EN_JUEGO';
    guardada.pagos = [
      {
        concepto: 'SALDO',
        monto: Monto.crear('29.75'),
        redondeo: Monto.crear('0.05'),
        metodo: 'EFECTIVO',
        registradoEn: enLima('2026-11-27', '19:00'),
      },
    ];

    const reserva = await consultar.ejecutar(JUGADOR, '7K3Q9X');

    expect(reserva.pagos[0]).toMatchObject({
      monto: '29.75',
      redondeo: '0.05',
    });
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

  it('si recepción la pasó a otra cancha dice de cuál, desde cuándo y por qué', async () => {
    const { consultar, guardada } = await conUnaReservaSeparada();
    guardada.reubicacion = {
      canchaAnterior: 'Cancha 2',
      reubicadaEn: enLima('2026-11-27', '10:03'),
      motivo: 'Se rompió el arco de la Cancha 2.',
    };

    expect((await consultar.ejecutar(JUGADOR, '7K3Q9X')).reubicacion).toEqual({
      canchaAnterior: 'Cancha 2',
      reubicadaEn: enLima('2026-11-27', '10:03'),
      motivo: 'Se rompió el arco de la Cancha 2.',
    });
  });

  it('una reserva que nunca cambió de cancha no trae reubicación', async () => {
    const { consultar } = await conUnaReservaSeparada();

    expect(
      (await consultar.ejecutar(JUGADOR, '7K3Q9X')).reubicacion,
    ).toBeNull();
  });

  it('dice desde y hasta cuándo se hace el check-in con la ventana que guardó la reserva', async () => {
    const { consultar, guardada } = await conUnaReservaSeparada();
    guardada.ventanaDeLlegada = { minutosAntes: 20, minutosDespues: 10 };

    expect((await consultar.ejecutar(JUGADOR, '7K3Q9X')).llegada).toEqual({
      desde: enLima('2026-11-28', '18:40'),
      hasta: enLima('2026-11-28', '19:10'),
    });
  });

  it('una reserva sin ventana guardada usa la inicial: 30 minutos antes y 15 después', async () => {
    const { consultar } = await conUnaReservaSeparada();

    expect((await consultar.ejecutar(JUGADOR, '7K3Q9X')).llegada).toEqual({
      desde: enLima('2026-11-28', '18:30'),
      hasta: enLima('2026-11-28', '19:15'),
    });
  });

  it('da las acciones que permite su estado', async () => {
    const { consultar } = await conUnaReservaSeparada();

    expect((await consultar.ejecutar(JUGADOR, '7K3Q9X')).acciones).toEqual([
      'PAGAR_ADELANTO',
      'CANCELAR',
    ]);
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

  it('muestra cada turno del bloque, tolerancia hasta el último y descuenta recortes', async () => {
    const { consultar, guardada } = await conUnaReservaSeparada();
    guardada.estado = 'CONFIRMADA';
    guardada.fin = enLima('2026-11-28', '21:00');
    guardada.precio = Monto.crear('160.00');
    guardada.pagos = [{ concepto: 'ADELANTO', monto: Monto.crear('120.00'), metodo: 'TARJETA', registradoEn: enLima('2026-11-27', '10:07') }];
    guardada.descuentoDeRecortes = Monto.crear('40.00');
    guardada.turnos = [
      { inicio: enLima('2026-11-28', '19:00'), fin: enLima('2026-11-28', '20:00'), precio: Monto.crear('80.00'), adelanto: Monto.crear('40.00') },
      { inicio: enLima('2026-11-28', '20:00'), fin: enLima('2026-11-28', '21:00'), precio: Monto.crear('80.00'), adelanto: Monto.crear('40.00'), liberado: true },
    ];
    const reserva = await consultar.ejecutar(JUGADOR, '7K3Q9X');
    expect(reserva.llegada).toEqual({ desde: enLima('2026-11-28', '18:30'), hasta: enLima('2026-11-28', '20:15') });
    expect(reserva).toMatchObject({ pagado: '80.00', saldo: '80.00' });
    expect(reserva.turnos).toEqual([
      { desde: '19:00', hasta: '20:00', precio: '80.00', adelanto: '40.00' },
      { desde: '20:00', hasta: '21:00', precio: '80.00', adelanto: '40.00', liberado: true },
    ]);
  });
});
