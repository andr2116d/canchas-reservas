import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { desafioResuelto } from '../../desafios/fabricas/desafio-resuelto';
import {
  ApisPeruDePrueba,
  TOKEN_DE_PRUEBA,
  usarApisPeruDePrueba,
} from '../dobles/apisperu-de-prueba';

const RUTA = '/api/consultas-de-dni';

describe('Consulta de DNI · seguridad', () => {
  const apisPeru = new ApisPeruDePrueba();
  let restaurar: () => void;
  let app: NestExpressApplication;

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
    const creada = await crearAppDePrueba();
    app = creada.app;
    await limpiarTablas(creada.prisma);
  });
  afterEach(() => {
    delete process.env.LIMITE_CONSULTAS_DE_DNI_POR_DIA;
    return app.close();
  });

  const enviar = (cuerpo: object, ip = '10.0.0.1') =>
    request(app.getHttpServer())
      .post(RUTA)
      .set('X-Forwarded-For', ip)
      .send(cuerpo);

  it('rechaza campos de más, un DNI que no es texto y caracteres de control', async () => {
    const malos = [
      { dni: '45678912', extra: 'x' },
      { dni: 45678912 },
      { dni: '4567\u00008912' },
      { dni: '4567891' },
    ];

    for (const cuerpo of malos) await enviar(cuerpo).expect(400);
    expect(apisPeru.pedidos).toEqual([]);
  });

  it('limita las consultas por hora desde una misma IP', async () => {
    for (let i = 0; i < 10; i++) await enviar({ dni: '45678912' }).expect(400);

    await enviar({ dni: '45678912' }).expect(429);
  });

  it('pone un tope diario a todas las consultas, vengan de la IP que vengan', async () => {
    process.env.LIMITE_CONSULTAS_DE_DNI_POR_DIA = '3';
    for (const ip of ['10.0.0.1', '10.0.0.2', '10.0.0.3'])
      await enviar({ dni: '45678912' }, ip).expect(400);

    await enviar({ dni: '45678912' }, '10.0.0.4').expect(429);
  });

  it('el mismo desafío enviado dos veces a la vez consulta una sola vez', async () => {
    const desafio = await desafioResuelto(app);

    const respuestas = await Promise.all(
      [1, 2].map(() => enviar({ dni: '45678912', desafio })),
    );

    expect(respuestas.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      200, 400,
    ]);
    expect(apisPeru.pedidos).toHaveLength(1);
  });

  it('si APIs Perú falla, la respuesta no deja ver el token ni el motivo', async () => {
    apisPeru.caido = true;
    const desafio = await desafioResuelto(app);

    const { body } = await enviar({ dni: '45678912', desafio }).expect(200);

    expect(body).toEqual({ tipo: 'no-disponible' });
    expect(JSON.stringify(body)).not.toContain(TOKEN_DE_PRUEBA);
  });
});
