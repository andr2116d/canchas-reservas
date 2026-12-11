import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { CIFRADOR, type Cifrador } from '../../../src/compartido/aplicacion/cifrador.port';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { VERIFICADOR_DE_PERSONAS } from '../../../src/modulos/desafios/api-desafios';
import { COOKIE_DE_INVITADO } from '../../../src/modulos/reserva-invitada/api-reserva-invitada';
import { VERSION_LEGAL_DEL_REGISTRO } from '../../../src/modulos/usuarios/api-usuarios';
import { cookieConNombre } from '../../compartido/soporte/cookie-de-sesion';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { MANANA, prepararElLocal } from '../../reservas/fabricas/local-listo';

const RUTA = '/api/reservas-invitadas';

describe('Seguridad en la reserva web sin cuenta', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let canchaId: number;
  let cifrador: Cifrador;
  const api = () => request(app.getHttpServer());

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba((modulo) =>
      modulo.overrideProvider(VERIFICADOR_DE_PERSONAS).useValue({
        verificar: (intento: string) => Promise.resolve(intento === 'solucion'),
      }),
    ));
    await limpiarTablas(prisma);
    canchaId = (await prepararElLocal(app)).canchas[0].id;
    cifrador = app.get(CIFRADOR);
  });
  afterEach(() => app.close());

  async function pedirYLeer(correo: string) {
    const { body } = await api().post(`${RUTA}/codigos`).send({ correo, desafio: 'solucion' }).expect(202);
    const carta = await prisma.correoSaliente.findFirstOrThrow({
      where: { asunto: 'Código para reservar en La Previa' },
      orderBy: { id: 'desc' },
    });
    const codigo = /\d{6}/.exec(cifrador.descifrar(carta.textoCifrado))?.[0] ?? '';
    return { id: String(body.id), codigo };
  }

  it('rechaza correo del dominio corporativo y cifra el correo personal en la solicitud', async () => {
    const rechazo = await api()
      .post(`${RUTA}/codigos`)
      .send({ correo: 'recepcion@laprevia.pe', desafio: 'solucion' })
      .expect(400);
    expect(rechazo.body.errores?.correo).toMatch(/laprevia\.pe/);

    await pedirYLeer('seguridad.invitado@example.test');
    const solicitud = await prisma.solicitudDeReservaInvitada.findFirstOrThrow();
    expect(solicitud.correoCifrado).toMatch(/^v2:/);
    expect(solicitud.correoCifrado).not.toContain('seguridad.invitado');
  });

  it('topa en 4 códigos por hora al mismo correo sin revelar si llegó al límite', async () => {
    for (let i = 0; i < 5; i++) {
      await api()
        .post(`${RUTA}/codigos`)
        .send({ correo: 'tope.codigos@example.test', desafio: 'solucion' })
        .expect(202);
    }
    expect(await prisma.solicitudDeReservaInvitada.count()).toBe(4);
    expect(await prisma.correoSaliente.count()).toBe(4);
  });

  it('inutiliza el código tras 6 intentos fallidos aunque el 7.º sea correcto', async () => {
    const { id, codigo } = await pedirYLeer('intentos.codigo@example.test');
    const falso = codigo === '000000' ? '000001' : '000000';
    for (let i = 0; i < 6; i++) {
      await api().post(`${RUTA}/verificacion`).send({ id, codigo: falso }).expect(400);
    }
    await api().post(`${RUTA}/verificacion`).send({ id, codigo }).expect(400);
  });

  it('rechaza campos extra, texto hostil y cookies de otra reserva', async () => {
    await api()
      .post(`${RUTA}/codigos`)
      .send({ correo: 'hostil\u0000@example.test', desafio: 'solucion' })
      .expect(400);
    await api()
      .post(`${RUTA}/codigos`)
      .send({ correo: 'extra@example.test', desafio: 'solucion', rol: 'ADMIN' })
      .expect(400);

    const datosA = await pedirYLeer('a@example.test');
    const cookieA = cookieConNombre(
      await api().post(`${RUTA}/verificacion`).send(datosA).expect(204),
      COOKIE_DE_INVITADO,
    );
    const datosB = await pedirYLeer('b@example.test');
    const cookieB = cookieConNombre(
      await api().post(`${RUTA}/verificacion`).send(datosB).expect(204),
      COOKIE_DE_INVITADO,
    );
    const base = {
      canchaId, fecha: MANANA(), precio: '80.00', adelanto: '40.00',
      nombres: 'Luis', apellidos: 'Paz Soto', fechaNacimiento: '1992-03-10',
      celular: '912345678', versionLegalAceptada: VERSION_LEGAL_DEL_REGISTRO, adicionales: [],
    };
    const resA = await api().post(RUTA).set('Cookie', cookieA).send({ ...base, desde: '18:00' }).expect(201);
    const resB = await api().post(RUTA).set('Cookie', cookieB).send({ ...base, desde: '19:00' }).expect(201);

    await api().get(`/api/reservas/${resA.body.codigo}`).set('Cookie', cookieB).expect(401);
    await api().get(`/api/reservas/${resA.body.codigo}/cancelacion`).set('Cookie', cookieB).expect(401);
    await api().get(`/api/reservas/${resB.body.codigo}/pago`).set('Cookie', cookieA).expect(401);
    await api().post(`${RUTA}/${resA.body.codigo}/acceso`).send({ clave: 'invalida' }).expect(400);
  });

  it('dos verificaciones simultáneas del mismo código aceptan solo una sin 500', async () => {
    const datos = await pedirYLeer('paralelo@example.test');
    const [a, b] = await Promise.all([
      api().post(`${RUTA}/verificacion`).send(datos),
      api().post(`${RUTA}/verificacion`).send(datos),
    ]);
    expect([a.status, b.status].sort((x, y) => x - y)).toEqual([204, 400]);
  });
});
