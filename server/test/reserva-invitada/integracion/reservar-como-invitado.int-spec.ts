import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { CIFRADOR, type Cifrador } from '../../../src/compartido/aplicacion/cifrador.port';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { VERIFICADOR_DE_PERSONAS } from '../../../src/modulos/desafios/api-desafios';
import { COOKIE_DE_INVITADO } from '../../../src/modulos/reserva-invitada/api-reserva-invitada';
import { VERSION_LEGAL_DEL_REGISTRO } from '../../../src/modulos/usuarios/api-usuarios';
import { cookieConNombre, cookieDe } from '../../compartido/soporte/cookie-de-sesion';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { dentroDe } from '../../compartido/soporte/fechas-de-prueba';
import { MANANA, prepararElLocal } from '../../reservas/fabricas/local-listo';
import { unJugadorValido } from '../../usuarios/fabricas/datos-registro-jugador';

const RUTA = '/api/reservas-invitadas';
const CORREO = 'invitacion.reserva@example.test';

describe('Reservar por la web sin crear una cuenta', () => {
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

  const pedido = (extras: Record<string, unknown> = {}) => ({
    canchaId, fecha: dentroDe(2), desde: '19:00', precio: '80.00', adelanto: '40.00',
    nombres: 'Ana', apellidos: 'Ramos Vega', fechaNacimiento: '1993-05-14',
    celular: '921345678', versionLegalAceptada: VERSION_LEGAL_DEL_REGISTRO, adicionales: [],
    ...extras,
  });

  async function codigoPorCorreo(correo = CORREO) {
    const { body } = await api().post(`${RUTA}/codigos`).send({ correo, desafio: 'solucion' }).expect(202);
    const carta = await prisma.correoSaliente.findFirstOrThrow({
      where: { asunto: 'Código para reservar en La Previa' },
      orderBy: { id: 'desc' },
    });
    const codigo = /\d{6}/.exec(cifrador.descifrar(carta.textoCifrado))?.[0];
    return { id: String(body.id), codigo };
  }

  async function verificar(correo = CORREO) {
    const datos = await codigoPorCorreo(correo);
    const res = await api().post(`${RUTA}/verificacion`).send(datos).expect(204);
    return cookieConNombre(res, COOKIE_DE_INVITADO);
  }

  it('separa una sola vez ante dos envíos, propone boleta sin documento y cancela solo al medio original', async () => {
    await api().post(RUTA).send(pedido()).expect(401);
    const cookie = await verificar();
    const respuestas = await Promise.all([
      api().post(RUTA).set('Cookie', cookie).send(pedido()),
      api().post(RUTA).set('Cookie', cookie).send(pedido()),
    ]);
    expect(respuestas.map(({ status }) => status)).toEqual([201, 201]);
    const codigo = String(respuestas[0].body.codigo);
    expect(respuestas[1].body.codigo).toBe(codigo);

    const reserva = await prisma.reserva.findUniqueOrThrow({ where: { codigo }, include: { titular: true } });
    expect(reserva.titular.contrasenaHash).toBeNull();
    expect(reserva.titular.nombresCifrado).not.toContain('Ana');

    await api().get('/api/cuenta').set('Cookie', cookie).expect(401);
    await api().get('/api/reservas').set('Cookie', cookie).expect(401);
    await api().get(`/api/reservas/${codigo}`).expect(401);
    await api().get('/api/reservas/XXXXXX/pago').set('Cookie', cookie).expect(401);
    await api().get(`/api/reservas/${codigo}`).set('Cookie', cookie).expect(200);

    const vistaPago = await api().get(`/api/reservas/${codigo}/pago`).set('Cookie', cookie).expect(200);
    expect(vistaPago.body).toMatchObject({ invitada: true, boletaSinDocumentoHasta: '700.00' });

    await api().post(`/api/reservas/${codigo}/pago`).set('Cookie', cookie).send({
      objetivo: 'ADELANTO', medio: 'TARJETA', monto: '40.00', token: 'demostracion-aprobado',
      aceptaCondiciones: true, versionDeCondiciones: VERSION_LEGAL_DEL_REGISTRO,
    }).expect(200);
    expect(await prisma.intentoDePago.findFirstOrThrow({ where: { reservaId: reserva.id } }))
      .toMatchObject({ boletaSinDocumento: true });

    const prevision = await api().get(`/api/reservas/${codigo}/cancelacion`).set('Cookie', cookie).expect(200);
    expect(prevision.body.formas).toEqual(['A_SUS_MEDIOS']);
    await api().post(`/api/reservas/${codigo}/cancelacion`).set('Cookie', cookie).send({
      forma: 'DINERO', totalADevolver: prevision.body.totalADevolver,
    }).expect(400);
    await api().post(`/api/reservas/${codigo}/cancelacion`).set('Cookie', cookie).send({
      forma: 'CREDITO', totalADevolver: prevision.body.totalADevolver,
    }).expect(400);
    const cancelada = await api().post(`/api/reservas/${codigo}/cancelacion`).set('Cookie', cookie).send({
      forma: 'A_SUS_MEDIOS', totalADevolver: prevision.body.totalADevolver,
    }).expect(200);
    expect(cancelada.body).toMatchObject({
      estado: 'CANCELADA',
      devolucionEnDinero: '0.00',
      devolucionEnCredito: '0.00',
      devolucionPorLaPasarela: prevision.body.totalADevolver,
    });
  });

  it('separa varios turnos como invitado y acepta boleta identificada con DNI cifrado', async () => {
    const resumen = await api()
      .get(`${RUTA}/resumen?canchaId=${canchaId}&fecha=${MANANA()}&desde=18:00&turnos=2`)
      .expect(200);
    expect(resumen.body.turnos).toHaveLength(2);
    expect(resumen.body.precio).toBe('160.00');

    const cookie = await verificar('varios.turnos@example.test');
    const { body } = await api().post(RUTA).set('Cookie', cookie).send(
      pedido({ desde: '18:00', turnos: 2, precio: '160.00', adelanto: '80.00' }),
    ).expect(201);
    const codigo = String(body.codigo);

    await api().post(`/api/reservas/${codigo}/pago`).set('Cookie', cookie).send({
      objetivo: 'ADELANTO', medio: 'TARJETA', monto: '80.00', token: 'demostracion-aprobado',
      boletaSinDocumento: false,
      documentoDeBoleta: { tipo: 'DNI', numero: '71234567' },
      aceptaCondiciones: true, versionDeCondiciones: VERSION_LEGAL_DEL_REGISTRO,
    }).expect(200);

    const intento = await prisma.intentoDePago.findFirstOrThrow({
      where: { reserva: { codigo } },
    });
    expect(intento.boletaSinDocumento).toBe(false);
    expect(intento.documentoDeBoletaCifrado).toMatch(/^v2:/);
    expect(intento.documentoDeBoletaCifrado).not.toContain('71234567');
  });

  it('rechaza desafío incorrecto, códigos usados y datos de una persona menor', async () => {
    await api().post(`${RUTA}/codigos`).send({ correo: CORREO, desafio: 'falso' }).expect(400);
    const datos = await codigoPorCorreo();
    const res = await api().post(`${RUTA}/verificacion`).send(datos).expect(204);
    const cookie = cookieConNombre(res, COOKIE_DE_INVITADO);
    await api().post(`${RUTA}/verificacion`).send(datos).expect(400);
    await api().post(RUTA).set('Cookie', cookie).send({ ...pedido(), fechaNacimiento: '2020-01-01' }).expect(400);
    expect(await prisma.reserva.count()).toBe(0);
  });

  it('recupera desde el enlace original y vincula solo a una cuenta, sin transferir propiedad', async () => {
    const cookie = await verificar();
    const { body } = await api().post(RUTA).set('Cookie', cookie).send(pedido()).expect(201);
    const codigo = String(body.codigo);
    const carta = await prisma.correoSaliente.findFirstOrThrow({
      where: { asunto: 'Enlace privado de tu reserva en La Previa' },
    });
    const clave = /#([a-zA-Z0-9_-]{43})/.exec(cifrador.descifrar(carta.textoCifrado))?.[1];
    const recuperada = cookieConNombre(
      await api().post(`${RUTA}/${codigo}/acceso`).send({ clave }).expect(204),
      COOKIE_DE_INVITADO,
    );
    const cuenta1 = cookieDe(await api().post('/api/jugadores').send(unJugadorValido()).expect(201));
    const cuenta2 = cookieDe(await api().post('/api/jugadores').send(
      unJugadorValido({ correo: 'otra.cuenta@example.test', numeroDocumento: '40000099', celular: '988776655' }),
    ).expect(201));

    await api().post(`${RUTA}/${codigo}/vinculacion`).set('Cookie', cuenta1).expect(401);
    await api().post(`${RUTA}/${codigo}/vinculacion`).set('Cookie', [cuenta1, recuperada]).expect(204);
    await api().post(`${RUTA}/${codigo}/vinculacion`).set('Cookie', [cuenta2, recuperada]).expect(409);

    const consulta = await api().get(`/api/reservas/${codigo}`).set('Cookie', cuenta1).expect(200);
    expect(consulta.body).toMatchObject({ soloConsulta: true, acciones: [] });
    await api().get(`/api/reservas/${codigo}/pago`).set('Cookie', cuenta1).expect(404);
  });
});
