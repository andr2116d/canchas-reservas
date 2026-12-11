import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../src/compartido/aplicacion/cifrador.port';
import { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { COOKIE_DE_INVITADO } from '../../../src/modulos/reserva-invitada/api-reserva-invitada';
import { hashDelAcceso } from '../../../src/modulos/reserva-invitada/infraestructura/secretos-de-la-reserva';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import {
  sesionDeAdministrador,
  sesionDeJugador,
  sesionDeRecepcionista,
} from '../../compartido/soporte/sesiones-de-prueba';
import {
  ApisPeruDePrueba,
  TOKEN_DE_PRUEBA,
  usarApisPeruDePrueba,
} from '../../usuarios/dobles/apisperu-de-prueba';
import { guardarReserva } from '../../reservas/fabricas/reserva-de-prueba';

const RUTA = '/api/consultas-de-ruc';
const hash = (valor: string) => createHash('sha256').update(valor).digest('hex');

describe('Consulta de RUC · integración y seguridad', () => {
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
    const creada = await crearAppDePrueba();
    app = creada.app;
    prisma = creada.prisma;
    await limpiarTablas(prisma);
  });
  afterEach(() => {
    delete process.env.LIMITE_CONSULTAS_DE_RUC_POR_HORA;
    delete process.env.LIMITE_CONSULTAS_DE_RUC_POR_DIA;
    return app.close();
  });

  const pedir = (
    cuerpo: object,
    cookie?: string,
    ruta = RUTA,
    ip = '10.0.0.1',
  ) => {
    const req = request(app.getHttpServer())
      .post(ruta)
      .set('X-Forwarded-For', ip);
    if (cookie) req.set('Cookie', cookie);
    return req.send(cuerpo);
  };

  it('exige sesión o acceso válido de reserva invitada', async () => {
    await pedir({ ruc: '20131312955' }).expect(401);
    await pedir(
      { ruc: '20131312955' },
      undefined,
      '/api/reservas/ABC123/consulta-de-ruc',
    ).expect(401);
    await pedir(
      { ruc: '20131312955' },
      `${COOKIE_DE_INVITADO}=clave-falsa`,
      '/api/reservas/ABC123/consulta-de-ruc',
    ).expect(401);
    expect(apisPeru.pedidos).toEqual([]);
  });

  it('funciona para jugador, recepción y administración, con estados activo, inactivo y no encontrado', async () => {
    const admin = await sesionDeAdministrador(app);
    const recepcion = await sesionDeRecepcionista(app, admin);
    const jugador = await sesionDeJugador(app);

    const activo = await pedir({ ruc: '20131312955' }, jugador).expect(200);
    expect(activo.headers['cache-control']).toBe('no-store');
    expect(activo.body).toEqual({
      tipo: 'encontrado',
      razonSocial: 'DEPORTES DEL NORTE S.A.C.',
      direccion: 'AV. LARCO 450, TRUJILLO',
      condicion: 'HABIDO',
    });

    const ruc10 = await pedir({ ruc: '10609940463' }, recepcion).expect(200);
    expect(ruc10.body).toEqual({
      tipo: 'encontrado',
      razonSocial: 'VARGAS VILLANUEVA JOHEL ANDREE',
      direccion: null,
      condicion: 'HABIDO',
    });

    const baja = await pedir({ ruc: '20100047218' }, admin).expect(200);
    expect(baja.body).toEqual({ tipo: 'inactivo', estado: 'BAJA DEFINITIVA' });

    const ausente = await pedir({ ruc: '20999999990' }, admin).expect(200);
    expect(ausente.body).toEqual({ tipo: 'no-encontrado' });
  });

  it('permite consultar a una reserva invitada solo con su propia cookie', async () => {
    await sesionDeJugador(app);
    const cancha = await prisma.cancha.create({
      data: {
        nombre: 'Cancha 1',
        nombreNormalizado: 'cancha 1',
        tipo: 'FUTBOL_5',
        tieneIluminacion: true,
      },
    });
    const reserva = await guardarReserva(prisma, {
      canchaId: cancha.id,
      inicio: '2026-12-20T10:00:00-05:00',
    });
    const clave = randomBytes(32).toString('base64url');
    const cifrador = app.get<Cifrador>(CIFRADOR);
    await prisma.solicitudDeReservaInvitada.create({
      data: {
        id: randomUUID(),
        correoCifrado: 'v2:demo',
        correoHash: hash('invitado@example.test'),
        codigoHash: hash('123456'),
        creadaEn: new Date(),
        venceEn: new Date(Date.now() + 600_000),
        accesoHash: hashDelAcceso(cifrador, clave),
        reservaId: reserva.id,
      },
    });

    const ok = await pedir(
      { ruc: '20131312955' },
      `${COOKIE_DE_INVITADO}=${clave}`,
      `/api/reservas/${reserva.codigo}/consulta-de-ruc`,
    ).expect(200);
    expect(ok.body).toMatchObject({
      tipo: 'encontrado',
      razonSocial: 'DEPORTES DEL NORTE S.A.C.',
    });

    await pedir(
      { ruc: '20131312955' },
      `${COOKIE_DE_INVITADO}=${clave}`,
      '/api/reservas/OTRO99/consulta-de-ruc',
    ).expect(401);
  });

  it('rechaza campos extra, RUC inválido y texto hostil sin llamar afuera', async () => {
    const jugador = await sesionDeJugador(app);
    const malos = [
      { ruc: '20131312955', extra: 'x' },
      { ruc: 20131312955 },
      { ruc: '20131312956' },
      { ruc: '2013131295' },
      { ruc: '201313\u00002955' },
    ];

    for (const cuerpo of malos) await pedir(cuerpo, jugador).expect(400);
    expect(apisPeru.pedidos).toEqual([]);
  });

  it('limita consultas por IP, aplica tope diario, tolera paralelo y no expone el token al fallar', async () => {
    const jugador = await sesionDeJugador(app);
    const paralelas = await Promise.all([
      pedir({ ruc: '20131312955' }, jugador, RUTA, '10.0.1.1'),
      pedir({ ruc: '10609940463' }, jugador, RUTA, '10.0.1.1'),
    ]);
    expect(paralelas.map((r) => r.status)).toEqual([200, 200]);

    apisPeru.caido = true;
    const caido = await pedir(
      { ruc: '20131312955' },
      jugador,
      RUTA,
      '10.0.1.2',
    ).expect(200);
    expect(caido.body).toEqual({ tipo: 'no-disponible' });
    expect(JSON.stringify(caido.body)).not.toContain(TOKEN_DE_PRUEBA);

    process.env.LIMITE_CONSULTAS_DE_RUC_POR_HORA = '2';
    await pedir({ ruc: '20131312955' }, jugador, RUTA, '10.0.2.1').expect(200);
    await pedir({ ruc: '20131312955' }, jugador, RUTA, '10.0.2.1').expect(200);
    await pedir({ ruc: '20131312955' }, jugador, RUTA, '10.0.2.1').expect(429);
  });
});
