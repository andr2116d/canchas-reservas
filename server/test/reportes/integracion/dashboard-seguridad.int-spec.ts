import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import {
  administradorSinDatos,
  sesionDeAdministrador,
  sesionDeJugador,
  sesionDeRecepcionista,
} from '../../compartido/soporte/sesiones-de-prueba';

const RUTA = '/api/administracion/reportes/dashboard';

describe('Consultar el dashboard: seguridad', () => {
  let app: NestExpressApplication;
  let administrador: string;
  let recepcion: string;
  let jugador: string;
  let sinDatos: string;

  beforeAll(async () => {
    const prueba = await crearAppDePrueba();
    app = prueba.app;
    await limpiarTablas(prueba.prisma);
    administrador = await sesionDeAdministrador(app);
    recepcion = await sesionDeRecepcionista(app, administrador);
    jugador = await sesionDeJugador(app);
    sinDatos = await administradorSinDatos(app);
  });
  afterAll(() => app?.close());

  it('deniega el acceso sin sesión', async () => {
    await request(app.getHttpServer()).get(RUTA).expect(401);
  });

  it('deniega el acceso a recepción, jugadores y administración sin datos confirmados', async () => {
    for (const cookie of [recepcion, jugador, sinDatos]) {
      await request(app.getHttpServer())
        .get(RUTA)
        .set('Cookie', cookie)
        .expect(403);
    }
  });

  it('valida el mes y rechaza filtros ajenos en una sesión autorizada', async () => {
    const api = () =>
      request(app.getHttpServer()).get(RUTA).set('Cookie', administrador);
    const invalido = await api()
      .query({ periodo: 'mes', mes: '2024-13' })
      .expect(400);
    expect(invalido.body.errores.mes).toBe(
      'Elige un mes válido en formato AAAA-MM.',
    );
    const futuro = await api()
      .query({ periodo: 'mes', mes: '9999-01' })
      .expect(400);
    expect(futuro.body.errores.mes).toBe('Elige el mes actual o uno anterior.');
    await api().query({ titularId: '1' }).expect(400);
    await api()
      .query({ periodo: 'mes', mes: ['2024-01', '2024-02'] })
      .expect(400);
  });
});
