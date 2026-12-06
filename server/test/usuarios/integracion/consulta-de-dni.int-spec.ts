import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeJugador } from '../../compartido/soporte/sesiones-de-prueba';
import { desafioResuelto } from '../../desafios/fabricas/desafio-resuelto';
import {
  ApisPeruDePrueba,
  usarApisPeruDePrueba,
} from '../dobles/apisperu-de-prueba';

const RUTA = '/api/consultas-de-dni';

describe('Consulta de DNI para el registro', () => {
  const apisPeru = new ApisPeruDePrueba();
  let restaurar: () => void;
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    restaurar = usarApisPeruDePrueba(await apisPeru.iniciar());
  });
  afterAll(async () => {
    restaurar();
    await apisPeru.detener();
  });
  beforeEach(async () => {
    apisPeru.caido = false;
    apisPeru.pedidos.length = 0;
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
  });
  afterEach(() => app.close());

  const consultar = async (dni: string, estado = 200) => {
    const desafio = await desafioResuelto(app);
    return request(app.getHttpServer())
      .post(RUTA)
      .send({ dni, desafio })
      .expect(estado);
  };

  it('devuelve los nombres y apellidos del DNI, escritos como nombres', async () => {
    const respuesta = await consultar('45678912');

    expect(respuesta.body).toEqual({
      tipo: 'encontrado',
      nombres: 'Valeria',
      apellidos: 'Leon Paredes',
    });
    expect(respuesta.headers['cache-control']).toBe('no-store');
  });

  it('dice si el DNI no está en el registro', async () => {
    const { body } = await consultar('87654321');

    expect(body).toEqual({ tipo: 'no-encontrado' });
  });

  it('si APIs Perú falla, la consulta no está disponible y se escribe a mano', async () => {
    apisPeru.caido = true;

    const { body } = await consultar('45678912');

    expect(body).toEqual({ tipo: 'no-disponible' });
  });

  it('un DNI que ya tiene cuenta de jugador no se consulta afuera', async () => {
    await sesionDeJugador(app);

    const { body } = await consultar('45678912');

    expect(body).toEqual({ tipo: 'con-cuenta' });
    expect(apisPeru.pedidos).toEqual([]);
  });

  it('sin el desafío anti-bots resuelto no consulta', async () => {
    const { body } = await request(app.getHttpServer())
      .post(RUTA)
      .send({ dni: '45678912' })
      .expect(400);

    expect(body.errores).toEqual({
      desafio: 'Espera a que termine la verificación y vuelve a intentarlo.',
    });
    expect(apisPeru.pedidos).toEqual([]);
  });

  it('no guarda nada de lo que responde el registro', async () => {
    await consultar('45678912');

    expect(await prisma.usuario.count()).toBe(0);
  });
});
