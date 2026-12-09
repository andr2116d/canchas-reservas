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

const DEL_DOCUMENTO = {
  numeroDocumento: '45678912',
  nombres: 'Valeria',
  apellidos: 'León Paredes',
  fechaNacimiento: '1998-05-14',
};

describe('Validación de identidad · seguridad', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let administrador: string;
  let recepcion: string;
  let jugador: string;
  let jugadorId: number;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    administrador = await sesionDeAdministrador(app);
    recepcion = await sesionDeRecepcionista(app, administrador);
    jugador = await sesionDeJugador(app);
    ({ id: jugadorId } = await prisma.usuario.findFirstOrThrow({
      where: { rol: 'JUGADOR' },
    }));
  });
  afterEach(() => app.close());

  const ruta = (id: number | string = jugadorId) =>
    `/api/recepcion/clientes/${id}/identidad`;

  it('sin sesión responde 401 y solo recepción valida', async () => {
    await request(app.getHttpServer()).get(ruta()).expect(401);
    for (const cookie of [jugador, administrador]) {
      await request(app.getHttpServer())
        .post(`${ruta()}/validacion`)
        .set('Cookie', cookie)
        .send(DEL_DOCUMENTO)
        .expect(403);
    }
  });

  it('ids fuera de rango, ajenos o de otro rol responden como si no existieran', async () => {
    const recepcionista = await prisma.usuario.findFirstOrThrow({
      where: { rol: 'RECEPCIONISTA' },
    });
    for (const id of ['99999999999', '-1', 'abc', recepcionista.id, 999999]) {
      await request(app.getHttpServer())
        .get(ruta(id))
        .set('Cookie', recepcion)
        .expect(404);
    }
  });

  it('rechaza campos de más, datos que no son texto y caracteres de control', async () => {
    const malos = [
      { ...DEL_DOCUMENTO, validadaPorId: 1 },
      { ...DEL_DOCUMENTO, numeroDocumento: 45678912 },
      { ...DEL_DOCUMENTO, nombres: 'Vale\u0000ria' },
    ];

    for (const cuerpo of malos)
      await request(app.getHttpServer())
        .post(`${ruta()}/validacion`)
        .set('Cookie', recepcion)
        .send(cuerpo)
        .expect(400);
    const cuenta = await prisma.usuario.findUniqueOrThrow({
      where: { id: jugadorId },
    });
    expect(cuenta.identidadValidadaEn).toBeNull();
  });

  it('las respuestas no exponen el documento ni datos cifrados', async () => {
    const consulta = await request(app.getHttpServer())
      .get(ruta())
      .set('Cookie', recepcion);
    const validacion = await request(app.getHttpServer())
      .post(`${ruta()}/validacion`)
      .set('Cookie', recepcion)
      .send(DEL_DOCUMENTO);

    for (const { body } of [consulta, validacion]) {
      expect(JSON.stringify(body)).not.toContain('45678912');
      expect(JSON.stringify(body)).not.toMatch(/cifrad|hash/i);
    }
  });
});
