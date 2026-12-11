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
import { unosDatosDelLocal } from '../fabricas/datos-del-local-validos';

describe('Seguridad de los datos del local', () => {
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
  const definir = (datos: object, cookie = administrador) =>
    api()
      .put('/api/datos-del-local')
      .set('Cookie', cookie)
      .send({ versionLeida: null, ...datos });

  it('sin sesión responde 401', async () => {
    await api().get('/api/datos-del-local').expect(401);
    await api()
      .put('/api/datos-del-local')
      .send(unosDatosDelLocal())
      .expect(401);
  });

  it('jugador y recepción no los consultan ni los definen', async () => {
    const jugador = await sesionDeJugador(app);
    const recepcion = await sesionDeRecepcionista(app, administrador);

    for (const cookie of [jugador, recepcion]) {
      await api().get('/api/datos-del-local').set('Cookie', cookie).expect(403);
      await definir(unosDatosDelLocal(), cookie).expect(403);
    }
    expect(await prisma.datosDelLocal.count()).toBe(0);
  });

  it('campos de más, tipos que no son texto o campos que faltan responden 400', async () => {
    await definir({ ...unosDatosDelLocal(), guardadoPorId: 1 }).expect(400);
    await definir({ ...unosDatosDelLocal(), ruc: 20131312955 }).expect(400);
    await definir({ ...unosDatosDelLocal(), correo: ['a@b.pe'] }).expect(400);
    const { ruc: _ruc, ...sinRuc } = unosDatosDelLocal();
    await definir(sinRuc).expect(400);
    expect(await prisma.datosDelLocal.count()).toBe(0);
  });

  it('textos enormes se cortan antes de llegar al dominio', async () => {
    const { body } = await definir({
      ...unosDatosDelLocal(),
      razonSocial: 'A'.repeat(5000),
    }).expect(400);

    expect(body.errores.razonSocial).toBe(
      'No puede tener más de 200 caracteres.',
    );
  });

  it('código o inyección SQL en los textos no se guarda', async () => {
    const intentos = [
      { razonSocial: "La Previa'; DROP TABLE usuario; --" },
      { razonSocial: '<script>alert(1)</script> S.A.C.' },
      { direccion: 'Av. Larco {{7*7}} 123' },
      { correo: 'x@y.pe\r\nBcc: otro@z.pe' },
    ];
    for (const intento of intentos)
      await definir({ ...unosDatosDelLocal(), ...intento }).expect(400);

    expect(await prisma.datosDelLocal.count()).toBe(0);
    expect(await prisma.usuario.count()).toBeGreaterThan(0);
  });

  it('texto hostil responde 400 en su campo', async () => {
    for (const ruc of [
      '2013131295\u0000',
      '20131\u00071295',
      '2013131295\uD800',
    ]) {
      await definir({ ...unosDatosDelLocal(), ruc }).expect(400);
    }
    expect(await prisma.datosDelLocal.count()).toBe(0);
  });
});
