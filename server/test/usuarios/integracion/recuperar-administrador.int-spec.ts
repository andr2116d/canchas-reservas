import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { ReglaInvalidaError } from '../../../src/compartido/dominio/dominio.error';
import { CORREO_DE_RECUPERACION_ADMIN } from '../../../src/compartido/infraestructura/configuracion/correo-de-recuperacion-admin';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { RestablecerAdministradorUseCase } from '../../../src/modulos/usuarios/aplicacion/restablecer-administrador.use-case';
import { esperarCorreos } from '../../compartido/soporte/bandeja-de-mailpit';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import {
  CONTRASENA_DEFINITIVA,
  iniciarSesion,
  sesionDeAdministrador,
  sesionDeRecepcionista,
} from '../../compartido/soporte/sesiones-de-prueba';
import { unJugadorValido } from '../fabricas/datos-registro-jugador';

const MENSAJE =
  'Si el correo está registrado, te enviamos un enlace para cambiar tu contraseña. Revisa también la carpeta de spam.';

describe('Recuperación de contraseña de administración', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let respaldo: string;
  let correoAdmin: string;
  let sesionAdmin: string;

  beforeEach(async () => {
    respaldo = `respaldo.${randomUUID()}@externo.test`;
    correoAdmin = 'administracion@laprevia.pe';
    ({ app, prisma } = await crearAppDePrueba((c) =>
      c.overrideProvider(CORREO_DE_RECUPERACION_ADMIN).useValue(respaldo),
    ));
    await limpiarTablas(prisma);
    sesionAdmin = await sesionDeAdministrador(app, correoAdmin);
  });
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());
  const pedir = (correo = correoAdmin, ip = '203.0.113.50') =>
    api()
      .post('/api/recuperaciones/pedido')
      .set('X-Forwarded-For', ip)
      .send({ correo });
  const cambiar = (codigo: string, contrasena: string) =>
    api().post('/api/recuperaciones/cambio').send({ codigo, contrasena });

  function codigoDe(texto: string): string {
    const codigo = /restablecer-contrasena#([\w-]+)/.exec(texto)?.[1];
    if (!codigo) throw new Error('El correo no trae el enlace.');
    return codigo;
  }

  it('envía el enlace y el aviso de cambio al correo de respaldo, cierra sesiones y audita', async () => {
    const pedido = await pedir().expect(200);
    expect(pedido.body).toEqual({ mensaje: MENSAJE });
    expect(JSON.stringify(pedido.body)).not.toContain(respaldo);

    const [correoDeEnlace] = await esperarCorreos(respaldo);
    const codigo = codigoDe(correoDeEnlace.texto);

    await cambiar(codigo, 'AdminNueva2026').expect(204);

    // La sesión previa quedó revocada, la clave anterior no sirve y la nueva sí.
    await api().get('/api/cuenta').set('Cookie', sesionAdmin).expect(401);
    await iniciarSesion(app, correoAdmin, CONTRASENA_DEFINITIVA).expect(401);
    await iniciarSesion(app, correoAdmin, 'AdminNueva2026').expect(200);

    // El aviso de cambio llega al correo de respaldo, nunca al corporativo.
    const recibidos = await esperarCorreos(respaldo, 2);
    expect(
      recibidos.some((c) => c.asunto === 'Tu contraseña de La Previa cambió'),
    ).toBe(true);
    expect(await prisma.correoSaliente.count()).toBe(2);

    const acciones = await prisma.registroAuditoria.findMany({
      where: {
        accion: { in: ['PEDIDO_DE_RECUPERACION', 'CAMBIO_CON_ENLACE'] },
      },
      orderBy: { id: 'asc' },
    });
    expect(acciones.map((a) => a.accion)).toEqual([
      'PEDIDO_DE_RECUPERACION',
      'CAMBIO_CON_ENLACE',
    ]);
  });

  it('dos cambios a la vez con el mismo enlace de administración solo aplican uno', async () => {
    await pedir().expect(200);
    const [correoDeEnlace] = await esperarCorreos(respaldo);
    const codigo = codigoDe(correoDeEnlace.texto);

    const respuestas = await Promise.all([
      cambiar(codigo, 'PrimeraAdmin2026'),
      cambiar(codigo, 'SegundaAdmin2026'),
    ]);

    expect(respuestas.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      204, 400,
    ]);
  });

  it('el enlace no sirve si la cuenta de administración se desactiva antes de usarlo', async () => {
    await pedir().expect(200);
    const [correoDeEnlace] = await esperarCorreos(respaldo);
    const codigo = codigoDe(correoDeEnlace.texto);
    await prisma.usuario.updateMany({
      where: { rol: 'ADMINISTRADOR' },
      data: { estado: 'INACTIVO' },
    });

    await cambiar(codigo, 'AdminNueva2026').expect(400);
  });

  it('el restablecimiento desde servidor genera temporal, cierra sesiones, anula enlaces y audita', async () => {
    // Deja un enlace previo abierto para confirmar que el restablecimiento lo anula.
    await pedir().expect(200);
    const [correoDeEnlace] = await esperarCorreos(respaldo);
    const codigoPrevio = codigoDe(correoDeEnlace.texto);

    const caso = app.get(RestablecerAdministradorUseCase);
    const resultado = await caso.ejecutar(correoAdmin);

    // Sesiones previas cerradas y enlace anterior anulado.
    await api().get('/api/cuenta').set('Cookie', sesionAdmin).expect(401);
    await cambiar(codigoPrevio, 'OtraClave2026').expect(400);

    // Contraseña vieja rechazada; nueva temporal entra y pide cambio.
    await iniciarSesion(app, correoAdmin, CONTRASENA_DEFINITIVA).expect(401);
    const ingreso = await iniciarSesion(
      app,
      correoAdmin,
      resultado.contrasenaTemporal,
    ).expect(200);
    expect(ingreso.body.requiereCambiarContrasena).toBe(true);

    const auditoria = await prisma.registroAuditoria.findFirst({
      where: { accion: 'RESTABLECIMIENTO_DE_CONTRASENA' },
    });
    expect(auditoria).not.toBeNull();
  });

  it('el restablecimiento desde servidor rechaza recepcionistas, jugadores y cuentas inactivas', async () => {
    await sesionDeRecepcionista(app, sesionAdmin);
    const correoJugador = `jugador.${randomUUID()}@externo.test`;
    await api()
      .post('/api/jugadores')
      .send(unJugadorValido({ correo: correoJugador }))
      .expect(201);
    const caso = app.get(RestablecerAdministradorUseCase);

    await expect(
      caso.ejecutar('rosa.quispe@laprevia.pe'),
    ).rejects.toBeInstanceOf(ReglaInvalidaError);
    await expect(caso.ejecutar(correoJugador)).rejects.toBeInstanceOf(
      ReglaInvalidaError,
    );

    await prisma.usuario.updateMany({
      where: { rol: 'ADMINISTRADOR' },
      data: { estado: 'INACTIVO' },
    });
    await expect(caso.ejecutar(correoAdmin)).rejects.toBeInstanceOf(
      ReglaInvalidaError,
    );
  });
});
