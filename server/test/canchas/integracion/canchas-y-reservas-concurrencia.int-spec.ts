import type { NestExpressApplication } from '@nestjs/platform-express';
import request, { type Response } from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import {
  MANANA,
  prepararElLocal,
  separarALas19,
  unJugadorMas,
} from '../../reservas/fabricas/local-listo';
import { unaCanchaValida } from '../fabricas/datos-cancha';

// La carrera aparecía casi siempre; con varios intentos una falla no pasa inadvertida.
const INTENTOS = 8;

type AccionDelAdministrador = (canchaId: number) => Promise<Response>;

describe('Reservar mientras administración cambia la misma cancha', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let administrador: string;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    ({ administrador } = await prepararElLocal(app));
  });
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());

  async function canchaNueva(nombre: string): Promise<number> {
    const { body } = await api()
      .post('/api/canchas')
      .set('Cookie', administrador)
      .send({ canchas: [unaCanchaValida({ nombre })] })
      .expect(201);
    return (body as { id: number }[])[0].id;
  }

  /** En cada intento, un jugador separa las 19:00 de mañana justo cuando administración actúa. */
  async function aLaVez(accion: AccionDelAdministrador) {
    const resultados: { canchaId: number; reserva: number; accion: number }[] =
      [];
    for (let intento = 1; intento <= INTENTOS; intento++) {
      const jugador = await unJugadorMas(app, intento);
      const canchaId = await canchaNueva(`A la vez ${intento}`);
      const [reserva, cambio] = await Promise.all([
        api()
          .post('/api/reservas')
          .set('Cookie', jugador)
          .send(separarALas19(canchaId)),
        accion(canchaId),
      ]);
      resultados.push({
        canchaId,
        reserva: reserva.status,
        accion: cambio.status,
      });
    }
    return resultados;
  }

  const sinErroresInternos = (
    resultados: { reserva: number; accion: number }[],
  ) =>
    expect(
      resultados.filter(
        ({ reserva, accion }) => reserva >= 500 || accion >= 500,
      ),
    ).toEqual([]);

  it('reservar y desactivar a la vez: nunca queda una reserva por jugar en una cancha desactivada', async () => {
    const resultados = await aLaVez((id) =>
      api()
        .post(`/api/canchas/${id}/desactivacion`)
        .set('Cookie', administrador),
    );

    sinErroresInternos(resultados);
    expect(
      resultados.filter((r) => r.reserva === 201 && r.accion === 204),
    ).toEqual([]);
    expect(
      await prisma.reserva.count({
        where: { cancha: { estado: 'DESACTIVADA' } },
      }),
    ).toBe(0);
  });

  it('reservar y quitar la luz a la vez: nunca queda una reserva de noche en una cancha sin luz', async () => {
    const resultados = await aLaVez((id) =>
      api()
        .put(`/api/canchas/${id}`)
        .set('Cookie', administrador)
        .send(
          unaCanchaValida({ nombre: `Sin luz ${id}`, tieneIluminacion: false }),
        ),
    );

    sinErroresInternos(resultados);
    expect(
      resultados.filter((r) => r.reserva === 201 && r.accion === 200),
    ).toEqual([]);
    expect(
      await prisma.reserva.count({
        where: { cancha: { tieneIluminacion: false } },
      }),
    ).toBe(0);
  });

  it('reservar y bloquear por mantenimiento a la vez: nunca queda una reserva dentro de un bloqueo programado', async () => {
    const resultados = await aLaVez((id) =>
      api()
        .post('/api/bloqueos')
        .set('Cookie', administrador)
        .send({
          canchaIds: [id],
          tipo: 'PROGRAMADO',
          desdeAhora: false,
          desdeFecha: MANANA(),
          desdeHora: '18:00',
          hastaFecha: MANANA(),
          hastaHora: '21:00',
          motivo: 'Peinado del césped.',
        }),
    );

    sinErroresInternos(resultados);
    expect(
      resultados.filter((r) => r.reserva === 201 && r.accion === 201),
    ).toEqual([]);
  });

  it('reservar y eliminar la cancha a la vez: ninguna de las dos responde un error interno', async () => {
    const resultados = await aLaVez((id) =>
      api().delete(`/api/canchas/${id}`).set('Cookie', administrador),
    );

    sinErroresInternos(resultados);
    expect(
      resultados.filter((r) => r.reserva === 201 && r.accion === 204),
    ).toEqual([]);
  });
});
