import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import {
  A_LAS,
  cancha,
  CODIGO,
  crear,
  unaReserva,
} from '../../../../test/reservas/fabricas/reubicar-de-prueba';

describe('ReubicarReservaUseCase: consultar', () => {
  it('ofrece las canchas libres del mismo tipo, sin la actual, y pregunta por el turno de la reserva', async () => {
    const { reubicar, disponibles } = crear();

    const opciones = await reubicar.consultar(CODIGO);

    expect(opciones.canchas).toEqual([
      { id: 2, nombre: 'Cancha 2', tieneIluminacion: true },
    ]);
    expect(opciones.reserva).toEqual({
      codigo: CODIGO,
      estado: 'CONFIRMADA',
      cliente: 'Lucía Ramos Vega',
      cancha: 'Cancha 1',
      fecha: '2026-11-22',
      desde: '05:30',
      hasta: '06:30',
    });
    // Pregunta por el rango exacto de la reserva, no por un turno de la cuadrícula.
    expect(disponibles.pedidos).toEqual([
      { tipo: 'FUTBOL_5', inicio: A_LAS('05:30'), fin: A_LAS('06:30') },
    ]);
  });

  it('sin canchas libres devuelve la lista vacía para que recepción pase a cancelar por falla', async () => {
    const { reubicar } = crear(unaReserva(), {
      necesitaLuz: false,
      canchas: [cancha(1), cancha(4, { noDisponible: 'OCUPADA' })],
    });

    expect((await reubicar.consultar(CODIGO)).canchas).toEqual([]);
  });

  it('un turno de medianoche termina a las 24:00', async () => {
    const { reubicar, disponibles } = crear(
      unaReserva({
        inicio: new Date('2026-11-22T23:00:00.000-05:00'),
        fin: new Date('2026-11-23T00:00:00.000-05:00'),
      }),
    );

    expect((await reubicar.consultar(CODIGO)).reserva).toMatchObject({
      desde: '23:00',
      hasta: '24:00',
    });
    expect(disponibles.pedidos[0]).toMatchObject({
      inicio: new Date('2026-11-22T23:00:00.000-05:00'),
      fin: new Date('2026-11-23T00:00:00.000-05:00'),
    });
  });

  it('una pendiente de pago también se puede reubicar', async () => {
    const { reubicar } = crear(
      unaReserva({ estado: 'PENDIENTE_DE_PAGO', venceEn: A_LAS('05:10') }),
    );

    expect((await reubicar.consultar(CODIGO)).reserva.estado).toBe(
      'PENDIENTE_DE_PAGO',
    );
  });

  it('un turno que ya empezó se sigue pudiendo reubicar hasta que termina', async () => {
    const { reubicar, reloj } = crear();
    reloj.avanzarMinutos(45);

    await expect(reubicar.consultar(CODIGO)).resolves.toBeDefined();
    reloj.avanzarMinutos(60);
    await expect(reubicar.consultar(CODIGO)).rejects.toThrow(
      'El turno ya terminó: ya no se puede reubicar la reserva.',
    );
  });

  it.each([
    ['EN_JUEGO', 'en juego'],
    ['CANCELADA', 'cancelada'],
    ['AUSENTE', 'ausente'],
    ['FINALIZADA', 'finalizada'],
    ['PENDIENTE_DE_VALIDACION', 'pendiente de validación'],
  ] as const)('una %s no se reubica', async (estado, nombre) => {
    const { reubicar } = crear(unaReserva({ estado }));

    await expect(reubicar.consultar(CODIGO)).rejects.toThrow(
      new ConflictoError(
        `La reserva está ${nombre}. Solo se reubica una reserva pendiente de pago o confirmada.`,
        {},
      ),
    );
  });

  it('una pendiente de pago que ya venció se ve expirada y no se reubica', async () => {
    const { reubicar } = crear(
      unaReserva({ estado: 'PENDIENTE_DE_PAGO', venceEn: A_LAS('04:59') }),
    );

    await expect(reubicar.consultar(CODIGO)).rejects.toThrow(
      'La reserva está expirada.',
    );
  });

  it.each(['', 'abc', 'XXXXXX'])(
    'el código %p no corresponde a ninguna reserva',
    async (codigo) => {
      const { reubicar } = crear();

      await expect(reubicar.consultar(codigo)).rejects.toThrow(
        ReservaNoEncontradaError,
      );
    },
  );
});
