import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeJugador } from '../../compartido/soporte/sesiones-de-prueba';
import { unaHojaValida } from '../fabricas/datos-de-hoja';
import { desafioResuelto } from '../../desafios/fabricas/desafio-resuelto';

const RUTA = '/api/libro-de-reclamaciones';
const ESPERA =
  'Espera a que termine la verificación y vuelve a enviar la hoja.';

describe('Libro de Reclamaciones · desafío anti-bots', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
  });
  afterEach(() => app.close());

  const enviar = (cuerpo: object, cookie?: string) => {
    const pedido = request(app.getHttpServer()).post(RUTA);
    if (cookie) pedido.set('Cookie', cookie);
    return pedido.send(cuerpo);
  };

  it('sin sesión y sin desafío resuelto no registra la hoja', async () => {
    const { body } = await enviar(unaHojaValida()).expect(400);

    expect(body.errores).toEqual({ desafio: ESPERA });
    expect(await prisma.hojaDeReclamacion.count()).toBe(0);
  });

  it('con el desafío resuelto registra la hoja', async () => {
    const desafio = await desafioResuelto(app);

    await enviar({ ...unaHojaValida(), desafio }).expect(201);

    expect(await prisma.hojaDeReclamacion.count()).toBe(1);
  });

  it('la misma solución no sirve dos veces', async () => {
    const desafio = await desafioResuelto(app);
    await enviar({ ...unaHojaValida(), desafio }).expect(201);

    const { body } = await enviar({ ...unaHojaValida(), desafio }).expect(400);

    expect(body.errores).toEqual({ desafio: ESPERA });
    expect(await prisma.hojaDeReclamacion.count()).toBe(1);
  });

  it('la misma solución enviada dos veces a la vez registra una sola hoja', async () => {
    const desafio = await desafioResuelto(app);

    const respuestas = await Promise.all(
      [1, 2].map(() => enviar({ ...unaHojaValida(), desafio })),
    );

    expect(respuestas.map((r) => r.status).sort()).toEqual([201, 400]);
    expect(await prisma.hojaDeReclamacion.count()).toBe(1);
  });

  it('una solución con la firma alterada o que no es del desafío no sirve', async () => {
    const desafio = await desafioResuelto(app);
    const datos = JSON.parse(Buffer.from(desafio, 'base64').toString());
    datos.challenge.parameters.cost = 0;
    const alterada = Buffer.from(JSON.stringify(datos)).toString('base64');

    for (const solucion of [alterada, 'no-es-base64', 'e30=']) {
      await enviar({ ...unaHojaValida(), desafio: solucion }).expect(400);
    }
    expect(await prisma.hojaDeReclamacion.count()).toBe(0);
  });

  it('con sesión de jugador no pide el desafío', async () => {
    const jugador = await sesionDeJugador(app);

    await enviar(unaHojaValida(), jugador).expect(201);
  });
});
