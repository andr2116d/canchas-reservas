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

/** Lo que recepción lee del DNI físico de la jugadora de la fábrica. */
const DEL_DOCUMENTO = {
  numeroDocumento: '45678912',
  nombres: 'Valeria',
  apellidos: 'León Paredes',
  fechaNacimiento: '1998-05-14',
};

describe('Validación de identidad en recepción', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let administrador: string;
  let recepcion: string;
  let jugador: string;
  let jugadorId: number;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    administrador = await sesionDeAdministrador(app);
    recepcion = await sesionDeRecepcionista(app, administrador);
    jugador = await sesionDeJugador(app);
    ({ id: jugadorId } = await prisma.usuario.findFirstOrThrow({
      where: { rol: 'JUGADOR' },
    }));
  });
  afterEach(() => app.close());

  const ruta = (id: number | string = jugadorId) =>
    `/api/recepcion/clientes/${id}/identidad`;
  const validar = (cuerpo: object = DEL_DOCUMENTO) =>
    request(app.getHttpServer())
      .post(`${ruta()}/validacion`)
      .set('Cookie', recepcion)
      .send(cuerpo);

  it('muestra los nombres y el tipo de documento por validar, sin el número', async () => {
    const { body } = await request(app.getHttpServer())
      .get(ruta())
      .set('Cookie', recepcion)
      .expect(200);

    expect(body).toEqual({
      nombres: 'Valeria',
      apellidos: 'León Paredes',
      tipoDocumento: 'DNI',
      validadaEn: null,
    });
  });

  it('valida la cuenta con quién y cuándo, y guarda los datos del documento cifrados', async () => {
    await validar({
      ...DEL_DOCUMENTO,
      apellidos: 'León Paredes De Ríos',
    }).expect(201);

    const cuenta = await prisma.usuario.findUniqueOrThrow({
      where: { id: jugadorId },
    });
    const recepcionista = await prisma.usuario.findFirstOrThrow({
      where: { rol: 'RECEPCIONISTA' },
    });
    expect(cuenta.identidadValidadaEn).not.toBeNull();
    expect(cuenta.identidadValidadaPorId).toBe(recepcionista.id);
    expect(cuenta.apellidosCifrado).not.toContain('León');
  });

  it('el jugador ve en su cuenta desde cuándo está validada', async () => {
    await validar().expect(201);

    const { body } = await request(app.getHttpServer())
      .get('/api/cuenta')
      .set('Cookie', jugador)
      .expect(200);

    expect(body.identidadValidadaEn).toEqual(expect.any(String));
  });

  it('el historial muestra quién validó la cuenta', async () => {
    await validar().expect(201);

    const { body } = await request(app.getHttpServer())
      .get('/api/historial')
      .query({ categoria: 'CUENTAS', accion: 'VALIDACION_DE_IDENTIDAD' })
      .set('Cookie', administrador)
      .expect(200);

    expect(body.registros).toHaveLength(1);
    expect(body.registros[0]).toMatchObject({
      categoria: 'CUENTAS',
      accion: 'VALIDACION_DE_IDENTIDAD',
      importante: false,
    });
  });

  it('no valida con un número que no es el de la cuenta', async () => {
    const { body } = await validar({
      ...DEL_DOCUMENTO,
      numeroDocumento: '87654321',
    }).expect(400);

    expect(body.errores.numeroDocumento).toBe(
      'No coincide con el documento de la cuenta. Valida solo con el documento de su titular.',
    );
    const cuenta = await prisma.usuario.findUniqueOrThrow({
      where: { id: jugadorId },
    });
    expect(cuenta.identidadValidadaEn).toBeNull();
  });

  it('una cuenta validada no se vuelve a validar, tampoco con dos pedidos a la vez', async () => {
    const respuestas = await Promise.all([validar(), validar()]);

    expect(respuestas.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      201, 409,
    ]);
    await validar().expect(409);
  });
});
