import { createHash, randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { esperarCorreos } from '../../compartido/soporte/bandeja-de-mailpit';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import {
  sesionDeAdministrador,
  sesionDeRecepcionista,
} from '../../compartido/soporte/sesiones-de-prueba';
import { unJugadorValido } from '../fabricas/datos-registro-jugador';

const ENLACE_INVALIDO = 'Este enlace ya no sirve. Pide uno nuevo.';

describe('Seguridad de la recuperación de contraseña', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let correo: string;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    correo = `jugador.${randomUUID()}@externo.test`;
    await api()
      .post('/api/jugadores')
      .send(unJugadorValido({ correo }))
      .expect(201);
  });
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());
  const pedir = (cuerpo: object, ip = '203.0.113.1') =>
    api()
      .post('/api/recuperaciones/pedido')
      .set('X-Forwarded-For', ip)
      .send(cuerpo);
  const cambiar = (cuerpo: object) =>
    api().post('/api/recuperaciones/cambio').send(cuerpo);

  /** Hash con el que la base guarda un código, para dejar enlaces de prueba. */
  const hashDe = (codigo: string) =>
    createHash('sha256').update(`recuperacion:${codigo}`, 'utf8').digest('hex');

  async function dejarEnlace(usuarioId: number, codigo: string) {
    const ahora = new Date();
    await prisma.enlaceDeRecuperacion.create({
      data: {
        usuarioId,
        codigoHash: hashDe(codigo),
        creadoEn: ahora,
        venceEn: new Date(ahora.getTime() + 30 * 60 * 1000),
      },
    });
  }

  it('ninguna de las dos rutas se guarda en caché ni abre una sesión', async () => {
    const pedido = await pedir({ correo }).expect(200);
    const cambio = await cambiar({ codigo: 'x', contrasena: 'nueva2026' });

    expect(pedido.headers['cache-control']).toBe('no-store');
    expect(cambio.headers['cache-control']).toBe('no-store');
    expect(pedido.headers['set-cookie']).toBeUndefined();
    expect(cambio.headers['set-cookie']).toBeUndefined();
  });

  it('el correo con el enlace es lo único que lleva el código: la respuesta del pedido no lo trae', async () => {
    const respuesta = await pedir({ correo }).expect(200);
    const [recibido] = await esperarCorreos(correo);
    const codigo = /#([\w-]+)/.exec(recibido.texto)?.[1] ?? '';

    expect(codigo.length).toBeGreaterThanOrEqual(40);
    expect(JSON.stringify(respuesta.body)).not.toContain(codigo);
  });

  it('rechaza campos que no declara y cuerpos mal formados, sin errores internos', async () => {
    const extra = await pedir({ correo, admin: true }).expect(400);
    expect(extra.body.errores.admin).toBe('Este campo no está permitido.');

    for (const cuerpo of [
      {},
      { correo: 123 },
      { correo: ['a@b.pe'] },
      { correo: { $ne: null } },
      { correo: 'sin-arroba' },
    ]) {
      const respuesta = await pedir(cuerpo, '203.0.113.9');
      expect(respuesta.status).toBe(400);
      expect(respuesta.body.statusCode).toBe(400);
    }

    const sinJson = await api()
      .post('/api/recuperaciones/cambio')
      .set('Content-Type', 'application/json')
      .send('{"codigo":');
    expect(sinJson.status).toBe(400);
    expect(sinJson.body.statusCode).toBe(400);
  });

  it('un código inventado se rechaza igual que uno vencido, y uno vacío o enorme ni se busca', async () => {
    const inventado = await cambiar({
      codigo: 'inventado',
      contrasena: 'nueva2026',
    }).expect(400);

    expect(inventado.body.errores).toEqual({ enlace: ENLACE_INVALIDO });
    for (const codigo of ['', 'a'.repeat(5000)]) {
      const respuesta = await cambiar({ codigo, contrasena: 'nueva2026' });
      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errores.codigo).toBe(ENLACE_INVALIDO);
    }
  });

  it('el límite de pedidos responde igual con un correo que no existe: no delata las cuentas', async () => {
    const inexistente = `nadie.${randomUUID()}@externo.test`;

    for (let pedido = 1; pedido <= 5; pedido++) {
      await pedir({ correo: inexistente }, `198.51.100.${pedido}`).expect(200);
    }
    const bloqueado = await pedir({ correo: inexistente }, '198.51.100.99');

    expect(bloqueado.status).toBe(429);
    expect(Number(bloqueado.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('limita los intentos de cambio con enlace desde una misma conexión', async () => {
    for (let intento = 1; intento <= 20; intento++) {
      await cambiar({ codigo: `inventado-${intento}`, contrasena: 'nueva2026' })
        .set('X-Forwarded-For', '198.51.100.7')
        .expect(400);
    }

    const bloqueo = await cambiar({
      codigo: 'inventado-21',
      contrasena: 'nueva2026',
    }).set('X-Forwarded-For', '198.51.100.7');

    expect(bloqueo.status).toBe(429);
    expect(bloqueo.body.mensaje).toBe(
      'Hubo demasiados intentos. Espera un momento y vuelve a intentarlo.',
    );
  });

  it('el enlace de una cuenta desactivada no sirve', async () => {
    const jugador = await prisma.usuario.findFirstOrThrow();
    await dejarEnlace(jugador.id, 'codigo-de-prueba');
    await prisma.usuario.update({
      where: { id: jugador.id },
      data: { estado: 'INACTIVO' },
    });

    const respuesta = await cambiar({
      codigo: 'codigo-de-prueba',
      contrasena: 'nueva2026',
    }).expect(400);

    expect(respuesta.body.errores.enlace).toBe(ENLACE_INVALIDO);
  });

  it('un enlace nunca sirve para cuentas del personal', async () => {
    const administrador = await sesionDeAdministrador(app);
    await sesionDeRecepcionista(app, administrador);
    const recepcionista = await prisma.usuario.findFirstOrThrow({
      where: { rol: 'RECEPCIONISTA' },
    });
    const antes = recepcionista.contrasenaHash;
    await dejarEnlace(recepcionista.id, 'codigo-del-personal');

    const respuesta = await cambiar({
      codigo: 'codigo-del-personal',
      contrasena: 'nueva2026',
    }).expect(400);

    expect(respuesta.body.errores.enlace).toBe(ENLACE_INVALIDO);
    const despues = await prisma.usuario.findUniqueOrThrow({
      where: { id: recepcionista.id },
    });
    expect(despues.contrasenaHash).toBe(antes);
  });

  it('el pedido de una cuenta de administración no deja enlace ni aviso', async () => {
    const administrador = 'administracion@laprevia.pe';
    await sesionDeAdministrador(app, administrador);

    await pedir({ correo: administrador }).expect(200);

    expect(await prisma.enlaceDeRecuperacion.count()).toBe(0);
    expect(await prisma.aviso.count()).toBe(0);
    expect(await prisma.correoSaliente.count()).toBe(0);
  });
});
