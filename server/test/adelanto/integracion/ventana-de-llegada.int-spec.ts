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

const FUERA_DE_RANGO = 'Ingresa un número entero de 0 a 120.';

describe('Ventana de check-in', () => {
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
  const definir = (
    datos: object = { minutosAntes: 45, minutosDespues: 10 },
    versionLeida: number | null = null,
  ) =>
    api()
      .put('/api/ventana-de-llegada')
      .send({ ...datos, versionLeida });
  const consultar = () => api().get('/api/ventana-de-llegada');

  it('sin ventana guardada responde la inicial: 30 minutos antes y 15 después', async () => {
    const { body } = await consultar().set('Cookie', administrador).expect(200);

    expect(body).toEqual({
      inicial: { minutosAntes: 30, minutosDespues: 15 },
      vigente: null,
      historial: [],
    });
  });

  it('el administrador define la ventana y queda una versión con quién la guardó', async () => {
    const { body } = await definir().set('Cookie', administrador).expect(200);

    expect(body.cambio).toBe(true);
    expect(body.vigente).toMatchObject({
      minutosAntes: 45,
      minutosDespues: 10,
      guardadaPor: 'Valeria León Paredes',
    });
    expect(body.vigente.version).toEqual(expect.any(Number));
    expect(await prisma.ventanaDeLlegada.count()).toBe(1);
  });

  it('no pisa la ventana que otra persona guardó: responde 409 con la vigente para todo el formulario', async () => {
    const { body: otra } = await definir()
      .set('Cookie', administrador)
      .expect(200);

    const { body } = await definir({ minutosAntes: 20, minutosDespues: 5 })
      .set('Cookie', administrador)
      .expect(409);

    expect(body.mensaje).toBe(
      'La ventana cambió mientras se editaba: ahora es de 45 min antes y 10 min después. Revísala y guarda otra vez.',
    );
    expect(body.errores).toEqual({});
    expect(body.datos).toEqual({
      minutosAntes: 45,
      minutosDespues: 10,
      version: otra.vigente.version,
    });
    expect(await prisma.ventanaDeLlegada.count()).toBe(1);
  });

  it('la ventana guardada sigue rigiendo al reiniciar el server', async () => {
    await definir({ minutosAntes: 50, minutosDespues: 20 })
      .set('Cookie', administrador)
      .expect(200);
    await app.close();
    ({ app, prisma } = await crearAppDePrueba());

    const { body } = await consultar().set('Cookie', administrador).expect(200);
    const club = await api().get('/api/club').expect(200);

    expect(body.vigente).toMatchObject({
      minutosAntes: 50,
      minutosDespues: 20,
    });
    expect(club.body.llegada).toEqual({ minutosAntes: 50, minutosDespues: 20 });
  });

  it('guardar lo mismo, aunque sea al mismo tiempo, no crea otra versión; un cambio sí', async () => {
    const respuestas = await Promise.all(
      Array.from({ length: 5 }, () => definir().set('Cookie', administrador)),
    );
    await definir(
      { minutosAntes: 0, minutosDespues: 120 },
      respuestas[0].body.vigente.version as number,
    )
      .set('Cookie', administrador)
      .expect(200);

    expect(respuestas.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    expect(respuestas.filter((r) => r.body.cambio)).toHaveLength(1);
    const { body } = await consultar().set('Cookie', administrador).expect(200);
    expect(
      body.historial.map((v: { minutosAntes: number }) => v.minutosAntes),
    ).toEqual([0, 45]);
  });

  it('guardar la ventana inicial sin cambios no crea una versión', async () => {
    const { body } = await definir({ minutosAntes: 30, minutosDespues: 15 })
      .set('Cookie', administrador)
      .expect(200);

    expect(body.cambio).toBe(false);
    expect(await prisma.ventanaDeLlegada.count()).toBe(0);
  });

  it('rechaza minutos fuera de 0 a 120 o con decimales en cada campo, sin guardar nada', async () => {
    const { body } = await definir({ minutosAntes: 121, minutosDespues: 1.5 })
      .set('Cookie', administrador)
      .expect(400);

    expect(body.errores).toEqual({
      minutosAntes: FUERA_DE_RANGO,
      minutosDespues: FUERA_DE_RANGO,
    });
    await definir({ minutosAntes: -1, minutosDespues: 0 })
      .set('Cookie', administrador)
      .expect(400);
    expect(await prisma.ventanaDeLlegada.count()).toBe(0);
  });

  it('responde 400 a campos de más, a minutos como texto y a campos que faltan', async () => {
    await definir({ minutosAntes: 30, minutosDespues: 15, activo: true })
      .set('Cookie', administrador)
      .expect(400);
    await definir({ minutosAntes: '30', minutosDespues: 15 })
      .set('Cookie', administrador)
      .expect(400);
    await definir({ minutosAntes: 30 })
      .set('Cookie', administrador)
      .expect(400);
    await definir({}).set('Cookie', administrador).expect(400);
    const { body } = await api()
      .put('/api/ventana-de-llegada')
      .set('Cookie', administrador)
      .send({ minutosAntes: 30, minutosDespues: 20 })
      .expect(400);
    expect(body.errores.versionLeida).toBe(
      'La versión que se editó no es válida. Recarga la página.',
    );
    expect(await prisma.ventanaDeLlegada.count()).toBe(0);
  });

  it('texto hostil en los minutos responde 400 sin guardar nada', async () => {
    for (const minutos of ['30\u0000', '3\u00070', '30\uD800']) {
      await definir({ minutosAntes: minutos, minutosDespues: 15 })
        .set('Cookie', administrador)
        .expect(400);
    }
    expect(await prisma.ventanaDeLlegada.count()).toBe(0);
  });

  it('cada cambio entra al historial con los minutos de antes y después', async () => {
    const { body: primera } = await definir()
      .set('Cookie', administrador)
      .expect(200);
    await definir(
      { minutosAntes: 60, minutosDespues: 10 },
      primera.vigente.version as number,
    )
      .set('Cookie', administrador)
      .expect(200);

    const { body } = await api()
      .get('/api/historial')
      .query({ categoria: 'VENTANA_DE_LLEGADA' })
      .set('Cookie', administrador)
      .expect(200);

    expect(body.registros[0]).toMatchObject({
      accion: 'EDICION',
      sujeto: 'Ventana de check-in',
      importante: false,
      detalle: [
        { campo: 'Antes del inicio', antes: '45 min', despues: '60 min' },
      ],
    });
  });

  it('solo administración consulta y define la ventana', async () => {
    const jugador = await sesionDeJugador(app);

    await definir().expect(401);
    await consultar().expect(401);
    await definir().set('Cookie', jugador).expect(403);
    await consultar().set('Cookie', jugador).expect(403);
  });

  it('recepción tampoco la consulta ni la define', async () => {
    const recepcion = await sesionDeRecepcionista(app, administrador);

    await definir().set('Cookie', recepcion).expect(403);
    await consultar().set('Cookie', recepcion).expect(403);
    expect(await prisma.ventanaDeLlegada.count()).toBe(0);
  });

  it('la base también rechaza minutos fuera de rango', async () => {
    const admin = await prisma.usuario.findFirstOrThrow({
      where: { rol: 'ADMINISTRADOR' },
    });

    await expect(
      prisma.ventanaDeLlegada.create({
        data: { minutosAntes: 121, minutosDespues: 0, guardadoPorId: admin.id },
      }),
    ).rejects.toThrow();
  });
});
