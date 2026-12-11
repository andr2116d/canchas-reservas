import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { dentroDe } from '../../compartido/soporte/fechas-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeRecepcionista } from '../../compartido/soporte/sesiones-de-prueba';
import {
  MANANA,
  prepararElLocal,
  separarALas19,
  unJugadorMas,
} from '../fabricas/local-listo';

/** Precio de cada hora del local de prueba: S/ 60 antes de las 18:00 y S/ 80 desde las 18:00. */
const precioDe = (hora: number) => (hora < 18 ? 60 : 80);

/** Lo que manda la pantalla para `turnos` turnos desde la hora dada, con sus montos totales. */
function pedido(
  canchaId: number,
  desde: number,
  turnos: number,
  fecha = MANANA(),
) {
  const precio = Array.from({ length: turnos }, (_, i) =>
    precioDe(desde + i),
  ).reduce((a, b) => a + b, 0);
  return separarALas19(canchaId, {
    fecha,
    desde: `${desde}:00`,
    turnos,
    precio: precio.toFixed(2),
    adelanto: (precio / 2).toFixed(2),
  });
}

describe('Reservar varios turnos a la vez', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let local: Awaited<ReturnType<typeof prepararElLocal>>;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    local = await prepararElLocal(app);
  });
  afterEach(() => app.close());

  const separar = (cuerpo: object, cookie: string) =>
    request(app.getHttpServer())
      .post('/api/reservas')
      .set('Cookie', cookie)
      .send(cuerpo);
  const cancha = () => local.canchas[0].id;

  /** Ninguna reserva que retiene su turno pisa a otra en la misma cancha. */
  async function sinCruces() {
    const reservas = await prisma.reserva.findMany({
      where: { canchaId: cancha() },
      orderBy: { inicio: 'asc' },
    });
    reservas.slice(1).forEach((reserva, i) => {
      expect(reserva.inicio.getTime()).toBeGreaterThanOrEqual(
        reservas[i].fin.getTime(),
      );
    });
    return reservas;
  }

  it('dos personas piden rangos que se cruzan: gana una entera y la otra sabe qué hora perdió', async () => {
    const [ana, beto] = await Promise.all([
      unJugadorMas(app, 1),
      unJugadorMas(app, 2),
    ]);

    const [a, b] = await Promise.all([
      separar(pedido(cancha(), 19, 2), ana),
      separar(pedido(cancha(), 20, 2), beto),
    ]);

    expect([a.status, b.status].sort()).toEqual([201, 409]);
    const perdedor = a.status === 409 ? a : b;
    expect(perdedor.body.datos.ocupados).toEqual(['20:00']);
    expect(await sinCruces()).toHaveLength(1);
    expect(await prisma.turnoDeReserva.count()).toBe(2);
  });

  it('muchas personas piden a la vez rangos de dos turnos que se cruzan en cadena: nada responde 500 y nada se pisa', async () => {
    const jugadores = await Promise.all(
      Array.from({ length: 8 }, (_, i) => unJugadorMas(app, i + 1)),
    );

    // Dos rondas, cada una en otra fecha: con rangos que se cruzan en parte, la base podía
    // trabarse en un bloqueo mutuo y responder 500.
    for (const fecha of [dentroDe(1), dentroDe(2)]) {
      const respuestas = await Promise.all(
        jugadores.map((cookie, i) =>
          separar(pedido(cancha(), 16 + (i % 5), 2, fecha), cookie),
        ),
      );
      expect(respuestas.map(({ status }) => status)).toEqual(
        respuestas.map(({ status }) => (status === 201 ? 201 : 409)),
      );
    }

    const guardadas = await sinCruces();
    expect(await prisma.turnoDeReserva.count()).toBe(guardadas.length * 2);
  });

  it('un doble clic separa una sola reserva', async () => {
    const ana = await unJugadorMas(app, 1);

    const respuestas = await Promise.all([
      separar(pedido(cancha(), 19, 3), ana),
      separar(pedido(cancha(), 19, 3), ana),
    ]);

    expect(respuestas.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(await prisma.reserva.count()).toBe(1);
    expect(await prisma.turnoDeReserva.count()).toBe(3);
  });

  it('dos pedidos a la vez de la misma cuenta no pasan juntos el tope de turnos sin pagar', async () => {
    const ana = await unJugadorMas(app, 1);

    const respuestas = await Promise.all([
      separar(pedido(local.canchas[0].id, 18, 3), ana),
      separar(pedido(local.canchas[1].id, 18, 3), ana),
    ]);

    expect(respuestas.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(
      respuestas.find(({ status }) => status === 409)?.body.mensaje,
    ).toContain('Sin pagar, una cuenta puede retener hasta 4 turnos');
    expect(await prisma.turnoDeReserva.count()).toBe(3);
  });

  it('recepción separa más turnos que el tope de la web y esas horas ya no se ofrecen', async () => {
    const recepcion = await sesionDeRecepcionista(app, local.administrador);
    const ana = await unJugadorMas(app, 1);
    const titular = await prisma.usuario.findFirstOrThrow({
      where: { rol: 'JUGADOR' },
    });

    const { body } = await request(app.getHttpServer())
      .post('/api/recepcion/reservas')
      .set('Cookie', recepcion)
      .send({
        titularId: titular.id,
        canchaId: cancha(),
        fecha: MANANA(),
        desde: '16:00',
        turnos: 6,
        precio: '440.00',
        adelanto: '220.00',
        cobro: { monto: '220.00', metodo: 'EFECTIVO' },
      })
      .expect(201);

    expect(body.estado).toBe('CONFIRMADA');
    expect(await prisma.turnoDeReserva.count()).toBe(6);
    const { body: rechazo } = await separar(
      pedido(cancha(), 21, 1),
      ana,
    ).expect(409);
    expect(rechazo.mensaje).toBe('Este turno ya no está libre. Elige otro.');
  });
});
