import type { AddressInfo } from 'node:net';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { RUTA_DEL_TIEMPO_REAL } from '../../../src/compartido/infraestructura/tiempo-real/ruta-del-tiempo-real';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeAdministrador } from '../../compartido/soporte/sesiones-de-prueba';

describe('Tope de turnos: guardados a la vez', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let administrador: string;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    administrador = await sesionDeAdministrador(app);
  });
  afterEach(() => app.close());

  const definir = (turnos: string, versionLeida: number | null = null) =>
    request(app.getHttpServer())
      .put('/api/tope-de-turnos')
      .set('Cookie', administrador)
      .send({ turnos, versionLeida });

  it('diez guardados iguales a la vez dejan una sola versión y todos responden bien', async () => {
    const respuestas = await Promise.all(
      Array.from({ length: 10 }, () => definir('6')),
    );

    expect(respuestas.map(({ status }) => status)).toEqual(
      Array.from({ length: 10 }, () => 200),
    );
    expect(respuestas.filter(({ body }) => body.cambio)).toHaveLength(1);
    expect(await prisma.topeDeTurnos.count()).toBe(1);
  });

  it('dos topes distintos editados sobre la misma versión: uno se guarda y el otro no pisa', async () => {
    const [a, b] = await Promise.all([definir('3'), definir('8')]);

    const estados = [a.status, b.status].sort((x, y) => x - y);
    expect(estados).toEqual([200, 409]);
    const ganador = a.status === 200 ? a : b;
    const perdedor = a.status === 409 ? a : b;
    expect(perdedor.body.datos).toEqual({
      turnos: ganador.body.vigente.turnos,
      version: ganador.body.vigente.version,
    });
    expect(await prisma.topeDeTurnos.count()).toBe(1);
  });

  it('muchos topes distintos a la vez: exactamente uno gana y nada responde 500', async () => {
    const respuestas = await Promise.all(
      ['1', '2', '3', '5', '6', '7', '8', '9'].map((turnos) => definir(turnos)),
    );

    expect(respuestas.every(({ status }) => [200, 409].includes(status))).toBe(
      true,
    );
    expect(respuestas.filter(({ status }) => status === 200)).toHaveLength(1);
    expect(await prisma.topeDeTurnos.count()).toBe(1);
  });

  it('un tope nuevo avisa al momento a quien está mirando los turnos', async () => {
    await app.listen(0);
    const { port } = app.getHttpServer().address() as AddressInfo;
    const navegador: Socket = io(`http://localhost:${port}/disponibilidad`, {
      path: RUTA_DEL_TIEMPO_REAL,
      addTrailingSlash: false,
      transports: ['websocket'],
    });
    await new Promise<void>((listo) =>
      navegador.once('connect', () => listo()),
    );
    const aviso = new Promise<void>((avisado) =>
      navegador.once('cambio', () => avisado()),
    );

    await definir('5').expect(200);

    await expect(aviso).resolves.toBeUndefined();
    navegador.close();
  });
});
