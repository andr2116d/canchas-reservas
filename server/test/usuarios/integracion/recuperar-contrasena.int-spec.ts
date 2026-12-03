import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { esperarCorreos } from '../../compartido/soporte/bandeja-de-mailpit';
import { cookieDe } from '../../compartido/soporte/cookie-de-sesion';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import {
  iniciarSesion,
  sesionDeAdministrador,
  sesionDeRecepcionista,
} from '../../compartido/soporte/sesiones-de-prueba';
import { unJugadorValido } from '../fabricas/datos-registro-jugador';

const MENSAJE =
  'Si el correo está registrado, te enviamos un enlace para cambiar tu contraseña. Revisa también la carpeta de spam.';
const ENLACE_INVALIDO = 'Este enlace ya no sirve. Pide uno nuevo.';
const ORIGINAL = 'pichanga10';
const NUEVA = 'golazo2026';

describe('Recuperar la contraseña', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let correo: string;
  let sesionAbierta: string;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    correo = `jugador.${randomUUID()}@externo.test`;
    const registro = await api()
      .post('/api/jugadores')
      .send(unJugadorValido({ correo, contrasena: ORIGINAL }))
      .expect(201);
    sesionAbierta = cookieDe(registro);
  });
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());
  const pedir = (direccion = correo, ip = '203.0.113.1') =>
    api()
      .post('/api/recuperaciones/pedido')
      .set('X-Forwarded-For', ip)
      .send({ correo: direccion });
  const cambiar = (codigo: string, contrasena = NUEVA) =>
    api().post('/api/recuperaciones/cambio').send({ codigo, contrasena });

  function codigoDe(texto: string): string | undefined {
    return /restablecer-contrasena#([\w-]+)/.exec(texto)?.[1];
  }

  /** Pide un enlace y devuelve el código que llegó por correo. */
  async function pedirYLeerCodigo(): Promise<string> {
    await pedir().expect(200);
    const [recibido] = await esperarCorreos(correo);
    const codigo = codigoDe(recibido.texto);
    if (!codigo) throw new Error('El correo no trae el enlace.');
    return codigo;
  }

  it('responde lo mismo, y tarda lo mismo, con un correo registrado y con uno que no existe', async () => {
    const duracion = async (direccion: string, ip: string) => {
      const inicio = Date.now();
      const respuesta = await pedir(direccion, ip).expect(200);
      return { milisegundos: Date.now() - inicio, cuerpo: respuesta.body };
    };

    const registrado = await duracion(correo, '203.0.113.10');
    const inexistente = await duracion(
      `nadie.${randomUUID()}@externo.test`,
      '203.0.113.11',
    );

    expect(registrado.cuerpo).toEqual({ mensaje: MENSAJE });
    expect(inexistente.cuerpo).toEqual(registrado.cuerpo);
    expect(
      Math.abs(registrado.milisegundos - inexistente.milisegundos),
    ).toBeLessThan(250);
  });

  it('el correo del jugador trae el enlace con el código después de «#»', async () => {
    const codigo = await pedirYLeerCodigo();

    const [recibido] = await esperarCorreos(correo);
    expect(recibido.texto).toContain(
      `http://localhost:3000/restablecer-contrasena#${codigo}`,
    );
    expect(recibido.texto).not.toContain('?');
  });

  it('en la base solo queda el hash del código, y el enlace vence a los 30 minutos', async () => {
    const codigo = await pedirYLeerCodigo();

    const [enlace] = await prisma.enlaceDeRecuperacion.findMany();
    expect(enlace.codigoHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(enlace)).not.toContain(codigo);
    expect(enlace.venceEn.getTime() - enlace.creadoEn.getTime()).toBe(
      30 * 60 * 1000,
    );
  });

  it('con el enlace elige una contraseña nueva: entra con ella y la anterior deja de servir', async () => {
    const codigo = await pedirYLeerCodigo();

    await cambiar(codigo).expect(204);

    await iniciarSesion(app, correo, NUEVA).expect(200);
    await iniciarSesion(app, correo, ORIGINAL).expect(401);
  });

  it('al cambiarla cierra todas las sesiones abiertas y le llega un correo de aviso', async () => {
    await api().get('/api/cuenta').set('Cookie', sesionAbierta).expect(200);
    const codigo = await pedirYLeerCodigo();

    await cambiar(codigo).expect(204);

    await api().get('/api/cuenta').set('Cookie', sesionAbierta).expect(401);
    const recibidos = await esperarCorreos(correo, 2);
    const aviso = recibidos.find(
      (c) => c.asunto === 'Tu contraseña de La Previa cambió',
    );
    expect(aviso?.texto).toContain(
      'Tu contraseña de La Previa cambió. Si no fuiste tú, escríbenos.',
    );
  });

  it('una contraseña que no cumple las reglas se rechaza y el enlace sigue sirviendo', async () => {
    const codigo = await pedirYLeerCodigo();

    const corta = await cambiar(codigo, 'abc1').expect(400);
    const sinNumero = await cambiar(codigo, 'sinnumeros').expect(400);

    expect(corta.body.errores.contrasena).toBe(
      'La contraseña debe tener al menos 8 caracteres.',
    );
    expect(sinNumero.body.errores.contrasena).toBe(
      'La contraseña debe incluir al menos un número.',
    );
    await cambiar(codigo).expect(204);
  });

  it('un enlace que ya se usó no deja cambiar la contraseña y ofrece pedir otro', async () => {
    const codigo = await pedirYLeerCodigo();
    await cambiar(codigo).expect(204);

    const segundo = await cambiar(codigo, 'otra2026xx').expect(400);

    expect(segundo.body.errores.enlace).toBe(ENLACE_INVALIDO);
    await iniciarSesion(app, correo, 'otra2026xx').expect(401);
  });

  it('un enlace vencido no deja cambiar la contraseña', async () => {
    const codigo = await pedirYLeerCodigo();
    const hace = (minutos: number) =>
      new Date(Date.now() - minutos * 60 * 1000);
    await prisma.enlaceDeRecuperacion.updateMany({
      data: { creadoEn: hace(31), venceEn: hace(1) },
    });

    const respuesta = await cambiar(codigo).expect(400);

    expect(respuesta.body.errores.enlace).toBe(ENLACE_INVALIDO);
    await iniciarSesion(app, correo, ORIGINAL).expect(200);
  });

  it('pedir otro enlace anula el anterior: solo sirve el más reciente', async () => {
    const primero = await pedirYLeerCodigo();
    await pedir().expect(200);
    const recibidos = await esperarCorreos(correo, 2);
    const segundo = recibidos
      .map((c) => codigoDe(c.texto))
      .find((codigo) => codigo && codigo !== primero);

    const viejo = await cambiar(primero).expect(400);

    expect(viejo.body.errores.enlace).toBe(ENLACE_INVALIDO);
    await cambiar(segundo ?? '').expect(204);
  });

  it('dos cambios a la vez con el mismo enlace: solo uno se aplica', async () => {
    const codigo = await pedirYLeerCodigo();

    const respuestas = await Promise.all([
      cambiar(codigo, 'primera2026'),
      cambiar(codigo, 'segunda2026'),
    ]);

    expect(respuestas.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      204, 400,
    ]);
    const [primera] = respuestas;
    const ganadora = primera.status === 204 ? 'primera2026' : 'segunda2026';
    const perdedora = primera.status === 204 ? 'segunda2026' : 'primera2026';
    await iniciarSesion(app, correo, ganadora).expect(200);
    await iniciarSesion(app, correo, perdedora).expect(401);
  });

  it('limita los pedidos a 5 por hora para un correo, desde cualquier IP', async () => {
    for (let pedido = 1; pedido <= 5; pedido++) {
      await pedir(correo, `198.51.100.${pedido}`).expect(200);
    }

    const bloqueo = await pedir(correo, '198.51.100.99').expect(429);

    expect(Number(bloqueo.headers['retry-after'])).toBeGreaterThan(0);
    expect(bloqueo.body.mensaje).toBe(
      'Hubo demasiados intentos. Espera un momento y vuelve a intentarlo.',
    );
  });

  it('limita los pedidos a 5 por hora para una IP, con cualquier correo', async () => {
    const otroCorreo = () => `otro.${randomUUID()}@externo.test`;
    for (let pedido = 1; pedido <= 5; pedido++) {
      await pedir(otroCorreo(), '192.0.2.50').expect(200);
    }

    await pedir(otroCorreo(), '192.0.2.50').expect(429);
  });

  describe('cuentas del personal, que no tienen buzón', () => {
    it('la recepcionista ve el mismo mensaje y administración recibe el aviso en la campana', async () => {
      const administrador = await sesionDeAdministrador(app);
      await sesionDeRecepcionista(app, administrador);

      const respuesta = await pedir('rosa.quispe@laprevia.pe').expect(200);

      expect(respuesta.body).toEqual({ mensaje: MENSAJE });
      const { body } = await api()
        .get('/api/avisos')
        .set('Cookie', administrador)
        .expect(200);
      const recepcionista = await prisma.usuario.findFirstOrThrow({
        where: { rol: 'RECEPCIONISTA' },
      });
      expect(body.avisos).toEqual([
        expect.objectContaining({
          tipo: 'RESTABLECIMIENTO_SOLICITADO',
          referencia: String(recepcionista.id),
        }),
      ]);
      expect(await prisma.correoSaliente.count()).toBe(0);
      expect(await prisma.enlaceDeRecuperacion.count()).toBe(0);
    });

    it('administración no recibe aviso por el pedido de un jugador ni de un correo desconocido', async () => {
      const administrador = await sesionDeAdministrador(app);

      await pedir().expect(200);
      await pedir(`nadie.${randomUUID()}@externo.test`, '203.0.113.2').expect(
        200,
      );

      const { body } = await api()
        .get('/api/avisos')
        .set('Cookie', administrador)
        .expect(200);
      expect(body.avisos).toEqual([]);
    });
  });

  it('deja en la auditoría, con fecha y hora, cada pedido y cada cambio con enlace', async () => {
    const codigo = await pedirYLeerCodigo();
    await cambiar(codigo).expect(204);

    const registros = await prisma.registroAuditoria.findMany({
      where: {
        accion: { in: ['PEDIDO_DE_RECUPERACION', 'CAMBIO_CON_ENLACE'] },
      },
      orderBy: { id: 'asc' },
    });
    const jugador = await prisma.usuario.findFirstOrThrow();
    expect(registros.map((r) => r.accion)).toEqual([
      'PEDIDO_DE_RECUPERACION',
      'CAMBIO_CON_ENLACE',
    ]);
    for (const registro of registros) {
      expect(registro.usuarioAfectadoId).toBe(jugador.id);
      expect(registro.ocurridoEn.getTime()).toBeGreaterThan(0);
    }
  });
});
