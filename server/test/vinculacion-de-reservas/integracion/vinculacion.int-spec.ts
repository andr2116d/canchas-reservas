import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { VERSION_LEGAL_DEL_REGISTRO } from '../../../src/modulos/usuarios/api-usuarios';
import { ENTREGA_DEL_CODIGO } from '../../../src/modulos/vinculacion-de-reservas/aplicacion/vinculaciones.port';
import { cookieDe } from '../../compartido/soporte/cookie-de-sesion';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeRecepcionista } from '../../compartido/soporte/sesiones-de-prueba';
import { MANANA, prepararElLocal } from '../../reservas/fabricas/local-listo';
import { unJugadorValido } from '../../usuarios/fabricas/datos-registro-jugador';

const RUTA = '/api/vinculaciones-de-reservas';
const RECEPCION = '/api/recepcion/vinculaciones-de-reservas';
const cliente = {
  nombres: 'Ana',
  apellidos: 'Ramos Vega',
  tipoDocumento: 'DNI',
  numeroDocumento: '83417356',
  fechaNacimiento: '1993-05-14',
  celular: '921345678',
  correo: 'ana.mostrador@example.test',
  versionDelAviso: VERSION_LEGAL_DEL_REGISTRO,
};

describe('Vincular las reservas anteriores', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let recepcion: string;
  let jugador: string;
  let codigoDeReserva: string;
  const enviar = jest.fn<Promise<void>, [string, string, string]>();
  const api = () => request(app.getHttpServer());

  beforeEach(async () => {
    enviar.mockReset().mockResolvedValue(undefined);
    ({ app, prisma } = await crearAppDePrueba((modulo) =>
      modulo.overrideProvider(ENTREGA_DEL_CODIGO).useValue({ enviar }),
    ));
    await limpiarTablas(prisma);
    const local = await prepararElLocal(app);
    recepcion = await sesionDeRecepcionista(app, local.administrador);
    const alta = await api()
      .post('/api/recepcion/clientes')
      .set('Cookie', recepcion)
      .send(cliente)
      .expect(201);
    const reserva = await api()
      .post('/api/recepcion/reservas')
      .set('Cookie', recepcion)
      .send({
        titularId: Number(alta.body.cliente.id),
        canchaId: local.canchas[0].id,
        fecha: MANANA(),
        desde: '19:00',
        precio: '80.00',
        adelanto: '40.00',
        cobro: { monto: '40.00', metodo: 'EFECTIVO' },
      })
      .expect(201);
    codigoDeReserva = String(reserva.body.codigo);
    const registro = await api()
      .post('/api/jugadores')
      .send(
        unJugadorValido({
          numeroDocumento: cliente.numeroDocumento,
          celular: cliente.celular,
          correo: cliente.correo,
        }),
      )
      .expect(201);
    jugador = cookieDe(registro);
  });
  afterEach(() => app.close());

  async function pedirClave(cookie = jugador) {
    const { body } = await api()
      .post(`${RUTA}/pedidos`)
      .set('Cookie', cookie)
      .expect(201);
    return String(body.clave);
  }

  const autorizar = (
    clave: string,
    contacto: string,
    documento = cliente.numeroDocumento,
  ) =>
    api().post(RECEPCION).set('Cookie', recepcion).send({
      clave,
      contacto,
      tipoDocumento: 'DNI',
      numeroDocumento: documento,
      documentoFisicoConfirmado: true,
    });

  const solicitar = (canal: string, contacto: string) =>
    api()
      .post(`${RUTA}/codigos`)
      .set('Cookie', jugador)
      .send({ canal, contacto });

  const confirmar = (codigo: string, cookie = jugador) =>
    api().post(`${RUTA}/confirmacion`).set('Cookie', cookie).send({ codigo });

  it('oculta una coincidencia de datos de la cuenta y vincula en recepción sin cambiar el titular', async () => {
    await api().get(RUTA).expect(401);
    await api().get(RUTA).set('Cookie', recepcion).expect(403);
    await api().post(RECEPCION).set('Cookie', jugador).send({}).expect(403);
    const estado = await api().get(RUTA).set('Cookie', jugador).expect(200);
    expect(estado.body).toEqual({
      estado: 'POR_VERIFICAR',
      sugerir: false,
      usarWhatsapp: false,
      usarCorreo: false,
    });
    const detalle = () =>
      api().get(`/api/reservas/${codigoDeReserva}`).set('Cookie', jugador);
    await detalle().expect(404);
    const clave = await pedirClave();
    await autorizar(clave, 'NINGUNO', '83417357').expect(404);
    const titular = await prisma.reserva.findUniqueOrThrow({
      where: { codigo: codigoDeReserva },
    });

    const respuestas = await Promise.all([
      autorizar(clave, 'NINGUNO'),
      autorizar(clave, 'NINGUNO'),
    ]);

    expect(
      respuestas.map(({ status }) => status).sort((a, b) => a - b),
    ).toEqual([204, 404]);
    expect((await detalle().expect(200)).body.acciones).toEqual([]);
    const lista = await api()
      .get('/api/reservas')
      .set('Cookie', jugador)
      .expect(200);
    expect(lista.body.proximas).toEqual([
      expect.objectContaining({ codigo: codigoDeReserva }),
    ]);
    expect(
      await prisma.reserva.findUnique({ where: { codigo: codigoDeReserva } }),
    ).toEqual(titular);
    await api()
      .get(`/api/reservas/${codigoDeReserva}/cancelacion`)
      .set('Cookie', jugador)
      .expect(404);
  });

  it('solo envía a la ficha anterior y consume el código una vez incluso desde dos dispositivos', async () => {
    await solicitar('WHATSAPP', cliente.celular).expect(409);
    await autorizar(await pedirClave(), 'AMBOS').expect(204);
    await solicitar('WHATSAPP', '910020030').expect(409);

    await solicitar('WHATSAPP', cliente.celular).expect(204);
    await solicitar('CORREO', cliente.correo).expect(429);
    expect(enviar).toHaveBeenCalledTimes(1);
    const codigo = enviar.mock.calls[0][2];
    expect(enviar).toHaveBeenCalledWith(
      'WHATSAPP',
      cliente.celular,
      expect.stringMatching(/^\d{6}$/),
    );
    const guardada = await prisma.vinculacionDeReservas.findFirstOrThrow();
    expect(guardada.codigoHash).toBeTruthy();
    expect(guardada.codigoHash).not.toBe(codigo);
    await confirmar('mal').expect(400);

    const respuestas = await Promise.all([
      confirmar(codigo),
      confirmar(codigo),
    ]);

    expect(
      respuestas.map(({ status }) => status).sort((a, b) => a - b),
    ).toEqual([204, 409]);
    expect(await prisma.vinculacionDeReservas.findFirst()).toMatchObject({
      codigoHash: null,
      vinculadaEn: expect.any(Date),
    });
  });

  it('ante un fallo en WhatsApp permite el correo guardado, con intentos contados entre solicitudes simultáneas', async () => {
    await autorizar(await pedirClave(), 'AMBOS').expect(204);
    enviar.mockRejectedValueOnce(new Error('Proveedor temporalmente caído.'));
    await solicitar('WHATSAPP', cliente.celular).expect(500);

    await solicitar('CORREO', cliente.correo).expect(204);

    const correcto = enviar.mock.calls.at(-1)![2];
    const incorrecto = correcto === '000000' ? '000001' : '000000';
    await Promise.all(
      Array.from({ length: 5 }, () => confirmar(incorrecto).expect(409)),
    );
    await confirmar(correcto).expect(409);
    expect(await prisma.vinculacionDeReservas.findFirst()).toMatchObject({
      intentos: 5,
      vinculadaEn: null,
    });
  });

  it('un celular compartido requiere recepción y una clave vencida no autoriza', async () => {
    await api()
      .post('/api/recepcion/clientes')
      .set('Cookie', recepcion)
      .send({ ...cliente, numeroDocumento: '83417357' })
      .expect(201);
    const primera = await pedirClave();
    await autorizar(primera, 'WHATSAPP').expect(409);
    await prisma.vinculacionDeReservas.updateMany({
      data: { pedidoVenceEn: new Date(0) },
    });
    await autorizar(primera, 'NINGUNO').expect(404);

    await autorizar(await pedirClave(), 'NINGUNO').expect(204);
  });
  it('no confirma un código desde otra cuenta y rechaza teléfonos mal formados', async () => {
    await autorizar(await pedirClave(), 'WHATSAPP').expect(204);
    await solicitar('WHATSAPP', '123').expect(400);
    await solicitar('WHATSAPP', cliente.celular).expect(204);
    const otroRegistro = await api()
      .post('/api/jugadores')
      .send(unJugadorValido())
      .expect(201);
    const codigo = enviar.mock.calls[0][2];

    await confirmar(codigo, cookieDe(otroRegistro)).expect(409);

    await confirmar(codigo).expect(204);
  });

  it('solo personaliza la sugerencia tras validar el documento y comparar un contacto', async () => {
    const cuenta = await prisma.usuario.findFirstOrThrow({
      where: { rol: 'JUGADOR', contrasenaHash: { not: null } },
      orderBy: { id: 'desc' },
    });
    const personal = await prisma.usuario.findFirstOrThrow({
      where: { rol: 'RECEPCIONISTA' },
    });
    await prisma.usuario.update({
      where: { id: cuenta.id },
      data: {
        identidadValidadaEn: new Date(),
        identidadValidadaPorId: personal.id,
      },
    });

    const estado = await api().get(RUTA).set('Cookie', jugador).expect(200);

    expect(estado.body).toEqual({
      estado: 'POR_VERIFICAR',
      sugerir: true,
      usarWhatsapp: false,
      usarCorreo: false,
    });
    await solicitar('WHATSAPP', cliente.celular).expect(409);
  });

  it('impide consumir el código cuando el destinatario pasó a estar compartido', async () => {
    await autorizar(await pedirClave(), 'WHATSAPP').expect(204);
    await solicitar('WHATSAPP', cliente.celular).expect(204);
    await api()
      .post('/api/recepcion/clientes')
      .set('Cookie', recepcion)
      .send({ ...cliente, numeroDocumento: '83417357' })
      .expect(201);

    await confirmar(enviar.mock.calls[0][2]).expect(409);

    await autorizar(await pedirClave(), 'NINGUNO').expect(204);
  });
});
