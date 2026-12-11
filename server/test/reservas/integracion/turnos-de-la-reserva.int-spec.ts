import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import {
  prepararElLocal,
  separarALas19,
  unJugadorMas,
} from '../fabricas/local-listo';
import { guardarReserva } from '../fabricas/reserva-de-prueba';

const NO_CUADRAN = /no cuadran con su horario o sus montos/;

describe('Los turnos de cada reserva', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let local: Awaited<ReturnType<typeof prepararElLocal>>;
  let jugador: string;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    local = await prepararElLocal(app);
    jugador = await unJugadorMas(app, 1);
  });
  afterEach(() => app.close());

  const cancha = () => local.canchas[0].id;
  const enLaHora = (inicio: string, horas: number) => ({
    inicio: new Date(inicio),
    fin: new Date(new Date(inicio).getTime() + horas * 3_600_000),
  });

  /** Una reserva de 19:00 a 21:00 a S/ 160 con S/ 80 de adelanto, con los turnos que se pidan, en una transacción. */
  const reservaConTurnos = (
    turnos: {
      inicio: string;
      horas: number;
      precio: string;
      adelanto: string;
    }[],
  ) =>
    prisma.$transaction(async (tx) => {
      const titular = await tx.usuario.findFirstOrThrow({
        where: { rol: 'JUGADOR' },
      });
      const regla = await tx.reglaDeCancelacion.findFirstOrThrow();
      await tx.reserva.create({
        data: {
          canchaId: cancha(),
          titularId: titular.id,
          creadaPorId: titular.id,
          ...enLaHora('2026-12-30T19:00:00-05:00', 2),
          estado: 'CONFIRMADA',
          codigo: 'TRN234',
          precio: '160.00',
          porcentajeDeAdelanto: 50,
          adelanto: '80.00',
          reglaDeCancelacionId: regla.id,
          canal: 'RECEPCION',
          turnos: {
            create: turnos.map(({ inicio, horas, precio, adelanto }) => ({
              ...enLaHora(inicio, horas),
              precio,
              adelanto,
            })),
          },
        },
      });
    });

  it('una reserva separada en la web guarda su turno con su precio y su adelanto', async () => {
    const { body } = await request(app.getHttpServer())
      .post('/api/reservas')
      .set('Cookie', jugador)
      .send(separarALas19(cancha()))
      .expect(201);

    const reserva = await prisma.reserva.findUniqueOrThrow({
      where: { codigo: body.codigo },
      include: { turnos: true },
    });
    expect(reserva.turnos).toHaveLength(1);
    expect(reserva.turnos[0]).toMatchObject({
      inicio: reserva.inicio,
      fin: reserva.fin,
    });
    expect(reserva.turnos[0].precio.toFixed(2)).toBe('80.00');
    expect(reserva.turnos[0].adelanto.toFixed(2)).toBe('40.00');
  });

  it('la base acepta turnos seguidos que suman el precio y el adelanto de la reserva', async () => {
    await reservaConTurnos([
      {
        inicio: '2026-12-30T19:00:00-05:00',
        horas: 1,
        precio: '80.00',
        adelanto: '40.00',
      },
      {
        inicio: '2026-12-30T20:00:00-05:00',
        horas: 1,
        precio: '80.00',
        adelanto: '40.00',
      },
    ]);

    expect(await prisma.turnoDeReserva.count()).toBe(2);
  });

  it.each([
    ['sin turnos', []],
    [
      'con un hueco entre turnos',
      [
        {
          inicio: '2026-12-30T19:00:00-05:00',
          horas: 0.5,
          precio: '80.00',
          adelanto: '40.00',
        },
        {
          inicio: '2026-12-30T20:00:00-05:00',
          horas: 1,
          precio: '80.00',
          adelanto: '40.00',
        },
      ],
    ],
    [
      'con precios que no suman el de la reserva',
      [
        {
          inicio: '2026-12-30T19:00:00-05:00',
          horas: 1,
          precio: '80.00',
          adelanto: '40.00',
        },
        {
          inicio: '2026-12-30T20:00:00-05:00',
          horas: 1,
          precio: '70.00',
          adelanto: '40.00',
        },
      ],
    ],
    [
      'con adelantos que no suman el de la reserva',
      [
        {
          inicio: '2026-12-30T19:00:00-05:00',
          horas: 1,
          precio: '80.00',
          adelanto: '40.00',
        },
        {
          inicio: '2026-12-30T20:00:00-05:00',
          horas: 1,
          precio: '80.00',
          adelanto: '30.00',
        },
      ],
    ],
    [
      'con un turno fuera del horario de la reserva',
      [
        {
          inicio: '2026-12-30T19:00:00-05:00',
          horas: 1,
          precio: '80.00',
          adelanto: '40.00',
        },
        {
          inicio: '2026-12-30T21:00:00-05:00',
          horas: 1,
          precio: '80.00',
          adelanto: '40.00',
        },
      ],
    ],
  ])(
    'la base rechaza una reserva %s, sin guardar nada',
    async (_caso, turnos) => {
      await expect(reservaConTurnos(turnos)).rejects.toThrow(NO_CUADRAN);

      expect(await prisma.reserva.count({ where: { codigo: 'TRN234' } })).toBe(
        0,
      );
      expect(await prisma.turnoDeReserva.count()).toBe(0);
    },
  );

  it('la base rechaza dos turnos que se pisan dentro de la misma reserva', async () => {
    await expect(
      reservaConTurnos([
        {
          inicio: '2026-12-30T19:00:00-05:00',
          horas: 1.5,
          precio: '80.00',
          adelanto: '40.00',
        },
        {
          inicio: '2026-12-30T19:30:00-05:00',
          horas: 0.5,
          precio: '80.00',
          adelanto: '40.00',
        },
      ]),
    ).rejects.toThrow();

    expect(await prisma.turnoDeReserva.count()).toBe(0);
  });

  it('la base no deja un adelanto mayor que el precio del turno ni un precio en cero', async () => {
    const reserva = await guardarReserva(prisma, {
      canchaId: cancha(),
      inicio: '2026-12-30T19:00:00-05:00',
    });

    for (const montos of [
      { precio: '30.00', adelanto: '40.00' },
      { precio: '0.00', adelanto: '0.00' },
    ])
      await expect(
        prisma.turnoDeReserva.create({
          data: {
            reservaId: reserva.id,
            ...enLaHora('2026-12-30T20:00:00-05:00', 1),
            ...montos,
          },
        }),
      ).rejects.toThrow();
  });

  it('cambiar un turno ya guardado para que deje de cuadrar se rechaza', async () => {
    const reserva = await guardarReserva(prisma, {
      canchaId: cancha(),
      inicio: '2026-12-30T19:00:00-05:00',
    });

    await expect(
      prisma.turnoDeReserva.updateMany({
        where: { reservaId: reserva.id },
        data: { precio: '50.00' },
      }),
    ).rejects.toThrow(NO_CUADRAN);
    const [turno] = await prisma.turnoDeReserva.findMany({
      where: { reservaId: reserva.id },
    });
    expect(turno.precio.toFixed(2)).toBe('60.00');
  });

  it('borrar una reserva borra sus turnos', async () => {
    const reserva = await guardarReserva(prisma, {
      canchaId: cancha(),
      inicio: '2026-12-30T19:00:00-05:00',
    });

    await prisma.reserva.delete({ where: { id: reserva.id } });

    expect(await prisma.turnoDeReserva.count()).toBe(0);
  });
});
