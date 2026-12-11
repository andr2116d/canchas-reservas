import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import {
  MANANA,
  prepararElLocal,
  separarALas19,
  unJugadorMas,
} from '../fabricas/local-listo';

describe('Reservar varios turnos seguidos', () => {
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

  const api = () => request(app.getHttpServer());
  const cancha = (n = 0) => local.canchas[n].id;
  /** De 19:00 a 22:00 son tres turnos de noche a S/ 80: S/ 240 con S/ 120 de adelanto. */
  const tresDeNoche = (cambios: object = {}) =>
    separarALas19(cancha(), {
      turnos: 3,
      precio: '240.00',
      adelanto: '120.00',
      ...cambios,
    });
  const separar = (cuerpo: object, cookie = jugador) =>
    api().post('/api/reservas').set('Cookie', cookie).send(cuerpo);

  it('separa tres turnos en una sola reserva, con cada turno, su precio y su parte del adelanto', async () => {
    const { body } = await separar(tresDeNoche()).expect(201);

    const guardada = await prisma.reserva.findUniqueOrThrow({
      where: { codigo: body.codigo },
      include: { turnos: { orderBy: { inicio: 'asc' } } },
    });
    expect(guardada.precio.toFixed(2)).toBe('240.00');
    expect(guardada.adelanto.toFixed(2)).toBe('120.00');
    expect(guardada.fin.getTime() - guardada.inicio.getTime()).toBe(
      3 * 3_600_000,
    );
    expect(
      guardada.turnos.map((t) => [t.precio.toFixed(2), t.adelanto.toFixed(2)]),
    ).toEqual([
      ['80.00', '40.00'],
      ['80.00', '40.00'],
      ['80.00', '40.00'],
    ]);
  });

  it('los turnos que cruzan del día a la noche suman su precio y reparten el adelanto en proporción', async () => {
    const { body } = await separar(
      separarALas19(cancha(), {
        desde: '17:00',
        turnos: 2,
        precio: '140.00',
        adelanto: '70.00',
      }),
    ).expect(201);

    const { turnos } = await prisma.reserva.findUniqueOrThrow({
      where: { codigo: body.codigo },
      include: { turnos: { orderBy: { inicio: 'asc' } } },
    });
    expect(turnos.map((t) => t.adelanto.toFixed(2))).toEqual([
      '30.00',
      '40.00',
    ]);
  });

  it('el resumen muestra cada turno y los totales que después se confirman', async () => {
    const { body } = await api()
      .get('/api/reservas/resumen')
      .query({
        canchaId: String(cancha()),
        fecha: MANANA(),
        desde: '19:00',
        turnos: '3',
      })
      .set('Cookie', jugador)
      .expect(200);

    expect(body).toMatchObject({
      desde: '19:00',
      hasta: '22:00',
      precio: '240.00',
      adelanto: '120.00',
    });
    expect(body.turnos).toHaveLength(3);
  });

  it('en el mapa, cada hora de la reserva se ve pendiente', async () => {
    await separar(tresDeNoche()).expect(201);

    const { body } = await api()
      .get('/api/disponibilidad')
      .query({ fecha: MANANA() })
      .expect(200);
    const estados = (
      body.tipos[0].turnos as {
        desde: string;
        canchas: { canchaId: number; estado: string }[];
      }[]
    )
      .filter((t) => ['19:00', '20:00', '21:00'].includes(t.desde))
      .map((t) => t.canchas.find((c) => c.canchaId === cancha())?.estado);
    expect(estados).toEqual(['PENDIENTE', 'PENDIENTE', 'PENDIENTE']);
  });

  it('si los montos que vio no son los del total, no separa y devuelve los totales', async () => {
    const { body } = await separar(
      tresDeNoche({ precio: '80.00', adelanto: '40.00' }),
    ).expect(409);

    expect(body.datos).toEqual({ precio: '240.00', adelanto: '120.00' });
    expect(await prisma.reserva.count()).toBe(0);
  });

  it('si no caben hasta el cierre, dice cuántos caben, sin guardar nada', async () => {
    const { body } = await separar(
      tresDeNoche({ desde: '20:00', precio: '240.00' }),
    ).expect(400);

    expect(body.errores).toEqual({
      turnos: 'Desde las 20:00 hay 2 turnos hasta el cierre.',
    });
    expect(await prisma.reserva.count()).toBe(0);
  });

  it('si otra persona tiene una de las horas, dice cuál y ofrece la otra cancha libre todo el rango', async () => {
    const otro = await unJugadorMas(app, 2);
    await separar(separarALas19(cancha(), { desde: '20:00' }), otro).expect(
      201,
    );

    const { body } = await separar(tresDeNoche()).expect(409);

    expect(body.mensaje).toBe(
      'El turno de las 20:00 ya no está libre. Elige otro horario u otra cancha.',
    );
    expect(body.datos).toEqual({
      ocupados: ['20:00'],
      otrasCanchas: [{ id: cancha(1), nombre: 'Cancha 2' }],
    });
    expect(await prisma.reserva.count()).toBe(1);
  });

  it('desde la web no separa más turnos que el tope', async () => {
    await api()
      .put('/api/tope-de-turnos')
      .set('Cookie', local.administrador)
      .send({ turnos: '2', versionLeida: null })
      .expect(200);

    const { body } = await separar(tresDeNoche()).expect(400);

    expect(body.errores).toEqual({
      turnos: 'Desde la web se separan hasta 2 turnos seguidos.',
    });
  });

  it('sin pagar, una cuenta no retiene más turnos que el tope sumando sus reservas', async () => {
    await separar(tresDeNoche()).expect(201);

    const { body } = await separar(
      separarALas19(cancha(1), {
        desde: '20:00',
        turnos: 2,
        precio: '160.00',
        adelanto: '80.00',
      }),
    ).expect(409);

    expect(body.mensaje).toBe(
      'Sin pagar, una cuenta puede retener hasta 4 turnos a la vez y esta ya tiene 3. Paga una reserva o espera a que venza para separar más.',
    );
    expect(await prisma.reserva.count()).toBe(1);
  });

  it('un turno solo sigue igual: sin indicar cuántos, se separa uno', async () => {
    const { body } = await separar(separarALas19(cancha())).expect(201);

    expect(
      await prisma.turnoDeReserva.count({
        where: { reserva: { codigo: body.codigo } },
      }),
    ).toBe(1);
  });

  it.each([
    ['cero', 0],
    ['más de 24', 25],
    ['con decimales', 1.5],
    ['en texto', '2'],
    ['negativa', -1],
    ['enorme', 1e308],
  ])(
    'una cantidad de turnos %s responde 400, nunca 500',
    async (_caso, turnos) => {
      const { body } = await separar(tresDeNoche({ turnos })).expect(400);

      expect(body.errores.turnos).toBe(
        'Elige cuántos turnos seguidos, de 1 a 24.',
      );
      expect(await prisma.reserva.count()).toBe(0);
    },
  );
});
