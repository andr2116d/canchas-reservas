import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeAdministrador } from '../../compartido/soporte/sesiones-de-prueba';
import { unosDatosDelLocal } from '../fabricas/datos-del-local-validos';

describe('Datos del local guardados a la vez', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let administrador: string;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    administrador = await sesionDeAdministrador(app);
  });
  afterEach(() => app.close());

  const definir = (datos: object) =>
    request(app.getHttpServer())
      .put('/api/datos-del-local')
      .set('Cookie', administrador)
      .send(datos);

  it('el mismo guardado enviado cinco veces a la vez crea una sola versión', async () => {
    const respuestas = await Promise.all(
      Array.from({ length: 5 }, () => definir(unosDatosDelLocal())),
    );

    expect(respuestas.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    expect(respuestas.filter((r) => r.body.cambio)).toHaveLength(1);
    expect(await prisma.datosDelLocal.count()).toBe(1);
  });

  it('dos guardados distintos a la vez quedan como dos versiones, sin perder ninguno', async () => {
    const respuestas = await Promise.all([
      definir(unosDatosDelLocal()),
      definir(unosDatosDelLocal({ fijo: '044123456' })),
    ]);

    expect(respuestas.map((r) => r.status)).toEqual([200, 200]);
    expect(await prisma.datosDelLocal.count()).toBe(2);
  });
});
