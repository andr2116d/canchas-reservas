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

describe('Plazo para pagar el adelanto', () => {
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
  const definir = (datos: object = { minutos: '30', versionLeida: null }) =>
    api().put('/api/plazo-de-pago').send(datos);

  it('sin plazo guardado dice que rigen 15 minutos por defecto', async () => {
    const { body } = await api()
      .get('/api/plazo-de-pago')
      .set('Cookie', administrador)
      .expect(200);

    expect(body).toEqual({ historial: [], porDefecto: 15 });
  });

  it('el administrador define el plazo y queda una versión con quién lo guardó', async () => {
    const { body } = await definir().set('Cookie', administrador).expect(200);

    expect(body.cambio).toBe(true);
    expect(body.vigente).toMatchObject({
      minutos: 30,
      guardadaPor: 'Valeria León Paredes',
    });
    expect(body.vigente.version).toEqual(expect.any(Number));
    expect(await prisma.plazoDePago.count()).toBe(1);
  });

  it('guardar los 15 minutos por defecto sin plazo guardado no crea versión', async () => {
    const { body } = await definir({ minutos: '15', versionLeida: null })
      .set('Cookie', administrador)
      .expect(200);

    expect(body).toEqual({ cambio: false, vigente: null });
    expect(await prisma.plazoDePago.count()).toBe(0);
  });

  it('la consulta da la versión vigente, que es la base del siguiente guardado', async () => {
    const { body: guardado } = await definir()
      .set('Cookie', administrador)
      .expect(200);

    const { body } = await api()
      .get('/api/plazo-de-pago')
      .set('Cookie', administrador)
      .expect(200);

    expect(body.vigente.version).toBe(guardado.vigente.version);
    await definir({ minutos: '45', versionLeida: body.vigente.version })
      .set('Cookie', administrador)
      .expect(200);
  });

  it('no pisa el plazo que otra persona guardó: responde 409 con el vigente', async () => {
    const { body: otro } = await definir({ minutos: '45', versionLeida: null })
      .set('Cookie', administrador)
      .expect(200);

    const { body } = await definir({ minutos: '30', versionLeida: null })
      .set('Cookie', administrador)
      .expect(409);

    expect(body.mensaje).toBe(
      'El plazo cambió mientras se editaba: ahora es de 45 minutos. Revísalo y guarda otra vez.',
    );
    expect(body.errores).toEqual({ minutos: body.mensaje });
    expect(body.datos).toEqual({ minutos: 45, version: otro.vigente.version });
    expect(await prisma.plazoDePago.count()).toBe(1);
  });

  it('el plazo guardado sigue rigiendo al reiniciar el server', async () => {
    await definir({ minutos: '40', versionLeida: null })
      .set('Cookie', administrador)
      .expect(200);
    await app.close();
    ({ app, prisma } = await crearAppDePrueba());

    const { body } = await api()
      .get('/api/plazo-de-pago')
      .set('Cookie', administrador)
      .expect(200);
    const club = await api().get('/api/club').expect(200);

    expect(body.vigente.minutos).toBe(40);
    expect(club.body.minutosParaPagar).toBe(40);
  });

  it('guardar lo mismo, aunque sea al mismo tiempo, no crea otra versión; un cambio sí', async () => {
    const iguales = await Promise.all(
      Array.from({ length: 5 }, () => definir().set('Cookie', administrador)),
    );
    const version = iguales[0].body.vigente.version as number;
    await definir({ minutos: '45', versionLeida: version })
      .set('Cookie', administrador)
      .expect(200);

    const { body } = await api()
      .get('/api/plazo-de-pago')
      .set('Cookie', administrador)
      .expect(200);

    expect(body.vigente.minutos).toBe(45);
    expect(body.historial.map((v: { minutos: number }) => v.minutos)).toEqual([
      45, 30,
    ]);
  });

  it('rechaza minutos fuera de rango, sin guardar nada', async () => {
    const { body } = await definir({ minutos: '1441', versionLeida: null })
      .set('Cookie', administrador)
      .expect(400);

    expect(body.errores).toEqual({
      minutos: 'Usa un número entero de minutos, de 1 a 1440.',
    });
    expect(await prisma.plazoDePago.count()).toBe(0);
  });

  it('responde 400 a campos de más y a minutos que no llegan como texto', async () => {
    await definir({ minutos: '30', versionLeida: null, activo: true })
      .set('Cookie', administrador)
      .expect(400);
    await definir({ minutos: 30, versionLeida: null })
      .set('Cookie', administrador)
      .expect(400);
    await definir({}).set('Cookie', administrador).expect(400);
    const { body } = await definir({ minutos: '30' })
      .set('Cookie', administrador)
      .expect(400);
    expect(body.errores.versionLeida).toBe(
      'La versión que se editó no es válida. Recarga la página.',
    );
    expect(await prisma.plazoDePago.count()).toBe(0);
  });

  it('cada cambio entra al historial con los minutos de antes y después', async () => {
    const { body: primero } = await definir({
      minutos: '30',
      versionLeida: null,
    })
      .set('Cookie', administrador)
      .expect(200);
    await definir({ minutos: '45', versionLeida: primero.vigente.version })
      .set('Cookie', administrador)
      .expect(200);

    const { body } = await api()
      .get('/api/historial')
      .query({ categoria: 'PLAZO_DE_PAGO' })
      .set('Cookie', administrador)
      .expect(200);

    expect(body.registros[0]).toMatchObject({
      accion: 'EDICION',
      sujeto: 'Plazo para pagar el adelanto',
      importante: false,
      detalle: [
        { campo: 'Minutos para pagar', antes: '30 min', despues: '45 min' },
      ],
    });
  });

  it('solo administración consulta y define el plazo', async () => {
    const jugador = await sesionDeJugador(app);

    await definir().set('Cookie', jugador).expect(403);
    await api().get('/api/plazo-de-pago').set('Cookie', jugador).expect(403);
    await definir().expect(401);
  });

  it('recepción tampoco lo consulta ni lo define', async () => {
    const recepcion = await sesionDeRecepcionista(app, administrador);

    await definir().set('Cookie', recepcion).expect(403);
    await api().get('/api/plazo-de-pago').set('Cookie', recepcion).expect(403);
  });

  it('texto hostil en los minutos responde 400 sin guardar nada', async () => {
    for (const minutos of ['30\u0000', '3\u00070', '30\uD800']) {
      await definir({ minutos, versionLeida: null })
        .set('Cookie', administrador)
        .expect(400);
    }
    expect(await prisma.plazoDePago.count()).toBe(0);
  });

  it('la base también rechaza minutos fuera de rango', async () => {
    const admin = await prisma.usuario.findFirstOrThrow({
      where: { rol: 'ADMINISTRADOR' },
    });

    await expect(
      prisma.plazoDePago.create({
        data: { minutos: 1441, guardadoPorId: admin.id },
      }),
    ).rejects.toThrow();
  });
});
