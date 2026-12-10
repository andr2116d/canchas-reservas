import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import {
  sesionDeAdministrador,
  sesionDeJugador,
  sesionDeRecepcionista,
} from '../../compartido/soporte/sesiones-de-prueba';

describe('Tope de turnos: seguridad', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let administrador: string;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    administrador = await sesionDeAdministrador(app);
  });
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());
  const definir = (cuerpo: object, cookie = administrador) =>
    api().put('/api/tope-de-turnos').set('Cookie', cookie).send(cuerpo);
  const adminId = async () =>
    (await prisma.usuario.findFirstOrThrow({ where: { rol: 'ADMINISTRADOR' } }))
      .id;

  it('sin sesión responde 401 y nadie más que administración lo consulta o lo define', async () => {
    const jugador = await sesionDeJugador(app);
    const recepcion = await sesionDeRecepcionista(app, administrador);
    const pedido = { turnos: '6', versionLeida: null };

    await api().get('/api/tope-de-turnos').expect(401);
    await api().put('/api/tope-de-turnos').send(pedido).expect(401);
    for (const cookie of [jugador, recepcion]) {
      await api().get('/api/tope-de-turnos').set('Cookie', cookie).expect(403);
      await definir(pedido, cookie).expect(403);
    }
    expect(await prisma.topeDeTurnos.count()).toBe(0);
  });

  it('rechaza campos de más, turnos que no llegan como texto y una versión que no se envió', async () => {
    await definir({ turnos: '6', versionLeida: null, extra: 1 }).expect(400);
    await definir({ turnos: 6, versionLeida: null }).expect(400);
    const sinVersion = await definir({ turnos: '6' }).expect(400);

    expect(sinVersion.body.errores.versionLeida).toBe(
      'La versión que se editó no es válida. Recarga la página.',
    );
    expect(await prisma.topeDeTurnos.count()).toBe(0);
  });

  it.each([
    ['texto', 'uno'],
    ['negativa', -1],
    ['cero', 0],
    ['con decimales', 1.5],
    ['mayor que un id de la base', 2_147_483_648],
    ['un número demasiado grande', 1e308],
  ])('una versión %s responde 400, nunca 500', async (_caso, versionLeida) => {
    await definir({ turnos: '6', versionLeida }).expect(400);
    expect(await prisma.topeDeTurnos.count()).toBe(0);
  });

  it('texto hostil en los turnos responde 400 sin guardar nada', async () => {
    for (const turnos of [
      '6\u0000',
      '6\u0007',
      '6\uD800',
      '6'.repeat(10_000),
    ]) {
      await definir({ turnos, versionLeida: null }).expect(400);
    }
    expect(await prisma.topeDeTurnos.count()).toBe(0);
  });

  it('la respuesta no expone ids ni datos cifrados de quien lo guardó', async () => {
    const { body } = await definir({ turnos: '6', versionLeida: null }).expect(
      200,
    );

    expect(Object.keys(body.vigente).sort()).toEqual([
      'guardadaEn',
      'guardadaPor',
      'turnos',
      'version',
    ]);
    expect(JSON.stringify(body)).not.toMatch(/Cifrado|Hash|guardadoPorId/);
  });

  it('la base rechaza un tope fuera de 1 a 24, aunque no pase por la API', async () => {
    const guardadoPorId = await adminId();

    for (const turnos of [0, 25, -3]) {
      await expect(
        prisma.topeDeTurnos.create({ data: { turnos, guardadoPorId } }),
      ).rejects.toThrow();
    }
    expect(await prisma.topeDeTurnos.count()).toBe(0);
  });

  it('la base no deja editar ni borrar una versión guardada', async () => {
    const { id } = await prisma.topeDeTurnos.create({
      data: { turnos: 6, guardadoPorId: await adminId() },
    });

    await expect(
      prisma.topeDeTurnos.update({ where: { id }, data: { turnos: 7 } }),
    ).rejects.toThrow('no se editan ni se borran');
    await expect(prisma.topeDeTurnos.delete({ where: { id } })).rejects.toThrow(
      'no se editan ni se borran',
    );
    expect(
      (await prisma.topeDeTurnos.findUniqueOrThrow({ where: { id } })).turnos,
    ).toBe(6);
  });
});
