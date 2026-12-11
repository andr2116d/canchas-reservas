import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../src/compartido/aplicacion/cifrador.port';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import {
  sesionDeAdministrador,
  sesionDeJugador,
} from '../../compartido/soporte/sesiones-de-prueba';

const RUTA = '/api/cuenta/avisos-por-whatsapp';

describe('Avisos por WhatsApp del jugador', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let jugador: string;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    jugador = await sesionDeJugador(app);
  });
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());
  const elegir = (acepta: unknown, cookie = jugador) =>
    api().put(RUTA).set('Cookie', cookie).send({ acepta });

  it('empieza aceptado desde el registro y muestra solo el final del celular', async () => {
    const { body } = await api().get(RUTA).set('Cookie', jugador).expect(200);

    expect(body).toEqual({
      acepta: true,
      desde: expect.any(String),
      celular: expect.stringMatching(/^•{5}\d{4}$/),
    });
  });

  it('acepta y retira; al retirar, lo pendiente ya no se envía', async () => {
    await elegir(true).expect(204);
    const titular = await prisma.usuario.findFirstOrThrow({
      where: { rol: 'JUGADOR' },
    });
    expect(titular.avisosPorWhatsappDesde).toBeInstanceOf(Date);
    const mensaje = await prisma.mensajeAlJugador.create({
      data: { clave: 'prueba:1', tipo: 'CHECK_IN', titularId: titular.id },
    });
    const cifrador = app.get<Cifrador>(CIFRADOR);
    await prisma.whatsappSaliente.create({
      data: {
        mensajeId: mensaje.id,
        destinatarioCifrado: cifrador.cifrar(
          '51952298729',
          'whatsapp_saliente.destinatario_cifrado',
        ),
        plantilla: 'laprevia_check_in',
        parametrosCifrados: cifrador.cifrar(
          '{}',
          'whatsapp_saliente.parametros_cifrados',
        ),
        proximoIntentoEn: new Date(),
      },
    });

    await elegir(false).expect(204);

    const { body } = await api().get(RUTA).set('Cookie', jugador).expect(200);
    expect(body).toMatchObject({ acepta: false, desde: null });
    expect(await prisma.whatsappSaliente.findFirstOrThrow()).toMatchObject({
      estado: 'FALLIDO',
      ultimoError: 'El jugador dejó de aceptar WhatsApp.',
    });
  });

  it('dos pedidos a la vez dejan una sola fecha y ninguno responde 500', async () => {
    const respuestas = await Promise.all([elegir(true), elegir(true)]);

    expect(respuestas.map(({ status }) => status)).toEqual([204, 204]);
    expect(
      (await prisma.usuario.findFirstOrThrow({ where: { rol: 'JUGADOR' } }))
        .avisosPorWhatsappDesde,
    ).toBeInstanceOf(Date);
  });

  it('sin sesión responde 401 y el personal no tiene este permiso', async () => {
    await api().get(RUTA).expect(401);
    await api().put(RUTA).send({ acepta: true }).expect(401);
    const administracion = await sesionDeAdministrador(app);

    await api().get(RUTA).set('Cookie', administracion).expect(403);
    await elegir(true, administracion).expect(403);
  });

  it('rechaza un valor que no es sí o no y los campos de más', async () => {
    const { body } = await elegir('si').expect(400);
    expect(JSON.stringify(body)).toContain(
      'Indica si se aceptan los avisos por WhatsApp.',
    );

    await api()
      .put(RUTA)
      .set('Cookie', jugador)
      .send({ acepta: true, celular: '999999999' })
      .expect(400);
    await api()
      .put(RUTA)
      .set('Cookie', jugador)
      .send({ acepta: '\u0000' })
      .expect(400);
  });
});
