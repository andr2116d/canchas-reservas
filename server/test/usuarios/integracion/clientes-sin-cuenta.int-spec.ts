import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { VERSION_LEGAL_DEL_REGISTRO } from '../../../src/modulos/usuarios/dominio/aceptacion-legal-registro';
import { cookieDe } from '../../compartido/soporte/cookie-de-sesion';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import {
  iniciarSesion,
  sesionDeRecepcionista,
} from '../../compartido/soporte/sesiones-de-prueba';
import { MANANA, prepararElLocal } from '../../reservas/fabricas/local-listo';
import { unJugadorValido } from '../fabricas/datos-registro-jugador';

describe('Clientes sin cuenta de recepción', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let local: Awaited<ReturnType<typeof prepararElLocal>>;
  let recepcion: string;

  const cliente = {
    nombres: 'Ana',
    apellidos: 'Ramos Vega',
    tipoDocumento: 'DNI',
    numeroDocumento: '83417356',
    fechaNacimiento: '1993-05-14',
    celular: '921345678',
    versionDelAviso: VERSION_LEGAL_DEL_REGISTRO,
  };
  const api = () => request(app.getHttpServer());
  const alta = (cambios: object) =>
    api()
      .post('/api/recepcion/clientes')
      .set('Cookie', recepcion)
      .send({ ...cliente, ...cambios });
  const reservar = (titularId: number) =>
    api()
      .post('/api/recepcion/reservas')
      .set('Cookie', recepcion)
      .send({
        titularId,
        canchaId: local.canchas[0].id,
        fecha: MANANA(),
        desde: '19:00',
        precio: '80.00',
        adelanto: '40.00',
        cobro: { monto: '40.00', metodo: 'EFECTIVO' },
      });

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    local = await prepararElLocal(app);
    recepcion = await sesionDeRecepcionista(app, local.administrador);
  });
  afterEach(() => app.close());

  it('el cliente ya registrado puede crear su cuenta con los mismos datos y la reserva sigue bajo el titular anterior', async () => {
    const correo = 'ana.mostrador@example.test';
    const { body } = await alta({ correo }).expect(201);
    const titularId = Number(body.cliente.id);
    const reserva = await reservar(titularId).expect(201);
    await api().post('/api/recuperaciones/pedido').send({ correo }).expect(200);
    expect(await prisma.enlaceDeRecuperacion.count()).toBe(0);
    const datos = unJugadorValido({
      numeroDocumento: cliente.numeroDocumento,
      correo,
    });
    const registro = await api().post('/api/jugadores').send(datos).expect(201);
    await iniciarSesion(app, correo, datos.contrasena).expect(200);
    await api()
      .get(`/api/reservas/${String(reserva.body.codigo)}`)
      .set('Cookie', cookieDe(registro))
      .expect(404);
    expect(
      await prisma.reserva.findUnique({
        where: { codigo: String(reserva.body.codigo) },
      }),
    ).toMatchObject({ titularId });
    expect(
      await prisma.usuario.findUnique({ where: { id: titularId } }),
    ).toMatchObject({ contrasenaHash: null });
    await api().post('/api/jugadores').send(datos).expect(409);
    const encontrados = await api()
      .post('/api/recepcion/clientes/buscar')
      .set('Cookie', recepcion)
      .send({
        tipoDocumento: cliente.tipoDocumento,
        numeroDocumento: cliente.numeroDocumento,
      })
      .expect(200);
    expect(encontrados.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: titularId, tieneCuenta: false }),
        expect.objectContaining({
          id: expect.any(Number),
          tieneCuenta: true,
        }),
      ]),
    );
    expect(encontrados.body).toHaveLength(2);
  });

  it('un correo compartido por dos clientes sin cuenta permite una sola cuenta web simultánea', async () => {
    const correo = 'familia@example.test';
    const otroDocumento = '83417357';
    await alta({ correo }).expect(201);
    await alta({ correo, numeroDocumento: otroDocumento }).expect(201);

    const respuestas = await Promise.all(
      [cliente.numeroDocumento, otroDocumento].map((numeroDocumento) =>
        api()
          .post('/api/jugadores')
          .send(unJugadorValido({ numeroDocumento, correo })),
      ),
    );

    expect(
      respuestas.map(({ status }) => status).sort((a, b) => a - b),
    ).toEqual([201, 409]);
    expect(
      await prisma.usuario.count({
        where: { rol: 'JUGADOR', contrasenaHash: null },
      }),
    ).toBe(2);
    expect(
      await prisma.usuario.count({
        where: { rol: 'JUGADOR', contrasenaHash: { not: null } },
      }),
    ).toBe(1);
  });

  it('registros simultáneos por recepción y web nunca crean dos clientes sin cuenta ni dos cuentas web', async () => {
    const correo = 'concurrencia@example.test';
    const datos = unJugadorValido({
      numeroDocumento: cliente.numeroDocumento,
      correo,
    });
    const [a, b, web] = await Promise.all([
      alta({ correo }).expect(201),
      alta({ correo }).expect(201),
      api().post('/api/jugadores').send(datos).expect(201),
    ]);
    expect(a.body.cliente.id).toBe(b.body.cliente.id);
    expect(
      await prisma.usuario.count({
        where: { rol: 'JUGADOR', contrasenaHash: { not: null } },
      }),
    ).toBe(1);
    await api().get('/api/cuenta').set('Cookie', cookieDe(web)).expect(200);
  });

  it('solo recepción puede dar de alta y un reenvío no reemplaza los datos guardados', async () => {
    const ruta = '/api/recepcion/clientes';
    await api().post(ruta).send(cliente).expect(401);
    await api()
      .post(ruta)
      .set('Cookie', local.administrador)
      .send(cliente)
      .expect(403);
    await alta({ tieneCuenta: true }).expect(400);
    const { body } = await alta({}).expect(201);
    const previo = await prisma.usuario.findUnique({
      where: { id: Number(body.cliente.id) },
    });

    const repetido = await alta({
      nombres: 'Otro Nombre',
      celular: '910020030',
    }).expect(201);

    expect(repetido.body).toEqual({ cliente: body.cliente, existente: true });
    expect(
      await prisma.usuario.findUnique({
        where: { id: Number(body.cliente.id) },
      }),
    ).toEqual(previo);
  });
});
