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

describe('Adelanto mínimo', () => {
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
  const definir = (datos: object = { porcentaje: '50', versionLeida: null }) =>
    api().put('/api/adelanto').send(datos);

  it('sin adelanto guardado propone 50 % y no hay vigente', async () => {
    const { body } = await api()
      .get('/api/adelanto')
      .set('Cookie', administrador)
      .expect(200);

    expect(body).toEqual({ historial: [], propuesta: 50 });
  });

  it('el administrador define el adelanto y queda una versión con quién lo guardó', async () => {
    const { body } = await definir().set('Cookie', administrador).expect(200);

    expect(body.cambio).toBe(true);
    expect(body.vigente).toMatchObject({
      porcentaje: 50,
      guardadaPor: 'Valeria León Paredes',
    });
    expect(body.vigente.version).toEqual(expect.any(Number));
    expect(await prisma.adelantoMinimo.count()).toBe(1);
  });

  it('el primer adelanto se guarda aunque sea el 50 % que se propone: la propuesta no rige', async () => {
    const { body } = await definir({ porcentaje: '50', versionLeida: null })
      .set('Cookie', administrador)
      .expect(200);

    expect(body.cambio).toBe(true);
    expect(await prisma.adelantoMinimo.count()).toBe(1);
  });

  it('no pisa el adelanto que otra persona guardó: responde 409 con el vigente', async () => {
    const { body: otro } = await definir({
      porcentaje: '40',
      versionLeida: null,
    })
      .set('Cookie', administrador)
      .expect(200);

    const { body } = await definir({ porcentaje: '60', versionLeida: null })
      .set('Cookie', administrador)
      .expect(409);

    expect(body.mensaje).toBe(
      'El adelanto cambió mientras se editaba: ahora es de 40 %. Revísalo y guarda otra vez.',
    );
    expect(body.errores).toEqual({ porcentaje: body.mensaje });
    expect(body.datos).toEqual({
      porcentaje: 40,
      version: otro.vigente.version,
    });
    expect(await prisma.adelantoMinimo.count()).toBe(1);
  });

  it('el adelanto guardado sigue rigiendo al reiniciar el server', async () => {
    await definir({ porcentaje: '35', versionLeida: null })
      .set('Cookie', administrador)
      .expect(200);
    await app.close();
    ({ app, prisma } = await crearAppDePrueba());

    const { body } = await api()
      .get('/api/adelanto')
      .set('Cookie', administrador)
      .expect(200);
    const club = await api().get('/api/club').expect(200);

    expect(body.vigente.porcentaje).toBe(35);
    expect(club.body.adelanto).toBe(35);
  });

  it('guardar lo mismo, aunque sea al mismo tiempo, no crea otra versión; un cambio sí', async () => {
    const iguales = await Promise.all(
      Array.from({ length: 5 }, () => definir().set('Cookie', administrador)),
    );
    const version = iguales[0].body.vigente.version as number;
    await definir({ porcentaje: '40', versionLeida: version })
      .set('Cookie', administrador)
      .expect(200);

    const { body } = await api()
      .get('/api/adelanto')
      .set('Cookie', administrador)
      .expect(200);

    expect(body.vigente.porcentaje).toBe(40);
    expect(
      body.historial.map((v: { porcentaje: number }) => v.porcentaje),
    ).toEqual([40, 50]);
  });

  it('rechaza un porcentaje fuera de rango, sin guardar nada', async () => {
    const { body } = await definir({ porcentaje: '101', versionLeida: null })
      .set('Cookie', administrador)
      .expect(400);

    expect(body.errores).toEqual({
      porcentaje: 'Usa un número entero de 1 a 100.',
    });
    expect(await prisma.adelantoMinimo.count()).toBe(0);
  });

  it('responde 400 a campos de más y a un porcentaje que no llega como texto', async () => {
    await definir({ porcentaje: '50', versionLeida: null, activo: true })
      .set('Cookie', administrador)
      .expect(400);
    await definir({ porcentaje: 50, versionLeida: null })
      .set('Cookie', administrador)
      .expect(400);
    await definir({}).set('Cookie', administrador).expect(400);
    const { body } = await definir({ porcentaje: '50' })
      .set('Cookie', administrador)
      .expect(400);
    expect(body.errores.versionLeida).toBe(
      'La versión que se editó no es válida. Recarga la página.',
    );
    expect(await prisma.adelantoMinimo.count()).toBe(0);
  });

  it('solo administración consulta y define el adelanto', async () => {
    const jugador = await sesionDeJugador(app);

    await definir().set('Cookie', jugador).expect(403);
    await api().get('/api/adelanto').set('Cookie', jugador).expect(403);
    await definir().expect(401);
  });

  it('recepción tampoco lo consulta ni lo define', async () => {
    const recepcion = await sesionDeRecepcionista(app, administrador);

    await definir().set('Cookie', recepcion).expect(403);
    await api().get('/api/adelanto').set('Cookie', recepcion).expect(403);
    expect(await prisma.adelantoMinimo.count()).toBe(0);
  });

  it('texto hostil en el porcentaje responde 400 sin guardar nada', async () => {
    for (const porcentaje of ['50\u0000', '5\u00070', '50\uD800']) {
      await definir({ porcentaje, versionLeida: null })
        .set('Cookie', administrador)
        .expect(400);
    }
    expect(await prisma.adelantoMinimo.count()).toBe(0);
  });

  it('cada cambio entra al historial como importante, con el porcentaje de antes y después', async () => {
    const { body: primero } = await definir({
      porcentaje: '40',
      versionLeida: null,
    })
      .set('Cookie', administrador)
      .expect(200);
    await definir({ porcentaje: '50', versionLeida: primero.vigente.version })
      .set('Cookie', administrador)
      .expect(200);

    const { body } = await api()
      .get('/api/historial')
      .query({ categoria: 'ADELANTO' })
      .set('Cookie', administrador)
      .expect(200);

    expect(body.registros[0]).toMatchObject({
      accion: 'EDICION',
      sujeto: 'Adelanto mínimo',
      importante: true,
      detalle: [
        { campo: 'Porcentaje del turno', antes: '40 %', despues: '50 %' },
      ],
    });
  });

  it('la base también rechaza un porcentaje fuera de rango', async () => {
    const admin = await prisma.usuario.findFirstOrThrow({
      where: { rol: 'ADMINISTRADOR' },
    });

    await expect(
      prisma.adelantoMinimo.create({
        data: { porcentaje: 0, guardadoPorId: admin.id },
      }),
    ).rejects.toThrow();
  });
});
