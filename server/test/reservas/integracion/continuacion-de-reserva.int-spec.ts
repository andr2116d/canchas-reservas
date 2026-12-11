import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { RELOJ } from '../../../src/compartido/aplicacion/reloj.port';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeRecepcionista } from '../../compartido/soporte/sesiones-de-prueba';
import { enLima } from '../fabricas/local-de-reservas';
import { MANANA, prepararElLocal, unJugadorMas } from '../fabricas/local-listo';

describe('Continuar un turno desde recepción', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let local: Awaited<ReturnType<typeof prepararElLocal>>;
  let recepcion: string;
  let fecha: string;
  let momento: Date;
  let titularId: number;
  let codigo: string;

  const api = () => request(app.getHttpServer());
  const ruta = () => `/api/recepcion/reservas/${codigo}/continuacion`;
  const al = (hora: string) => {
    momento = enLima(fecha, hora);
  };
  const cotizar = () => api().get(ruta()).set('Cookie', recepcion);
  const confirmar = (pedido: object) =>
    api().post(ruta()).set('Cookie', recepcion).send(pedido);
  const pedidoDeLas19 = () => ({
    canchaId: local.canchas[0].id,
    inicio: enLima(fecha, '19:00').toISOString(),
    fin: enLima(fecha, '20:00').toISOString(),
    precio: '80.00',
    cobro: { metodo: 'EFECTIVO', monto: '80.00' },
  });

  async function reservar(desde: string): Promise<string> {
    const { body } = await api()
      .post('/api/recepcion/reservas')
      .set('Cookie', recepcion)
      .send({
        titularId,
        canchaId: local.canchas[0].id,
        fecha,
        desde,
        precio: '80.00',
        adelanto: '40.00',
        cobro: { monto: '80.00', metodo: 'EFECTIVO' },
      })
      .expect(201);
    return String(body.codigo);
  }

  beforeEach(async () => {
    fecha = MANANA();
    al('17:40');
    ({ app, prisma } = await crearAppDePrueba((modulo) =>
      modulo.overrideProvider(RELOJ).useValue({ ahora: () => momento }),
    ));
    await limpiarTablas(prisma);
    local = await prepararElLocal(app);
    recepcion = await sesionDeRecepcionista(app, local.administrador);
    await unJugadorMas(app, 1);
    titularId = (
      await prisma.usuario.findFirstOrThrow({ where: { rol: 'JUGADOR' } })
    ).id;
    codigo = await reservar('18:00');
    al('18:01');
    await api()
      .post(`/api/recepcion/reservas/${codigo}/check-in`)
      .set('Cookie', recepcion)
      .send({})
      .expect(200);
  });

  afterEach(() => app.close());

  it('a las 19:01 cobra el turno completo, conserva el check-in y el mismo código, y lo deja listo para emitir', async () => {
    al('19:01');
    await cotizar()
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          desde: '19:00',
          hasta: '20:00',
          precio: '80.00',
        }),
      );
    await confirmar(pedidoDeLas19()).expect(200);

    const reserva = await prisma.reserva.findUniqueOrThrow({
      where: { codigo },
      include: { turnos: true, pagos: true },
    });
    expect(reserva).toMatchObject({
      estado: 'EN_JUEGO',
      checkInEn: enLima(fecha, '18:01'),
      fin: enLima(fecha, '20:00'),
    });
    expect(reserva.precio.toFixed(2)).toBe('160.00');
    expect(reserva.turnos).toHaveLength(2);
    expect(reserva.pagos).toContainEqual(
      expect.objectContaining({ concepto: 'SALDO', emitirComprobante: true }),
    );
    const { body } = await api()
      .get('/api/agenda')
      .set('Cookie', recepcion)
      .query({ fecha })
      .expect(200);
    expect(body.turnos).toContainEqual(
      expect.objectContaining({ codigo, hasta: '20:00', saldo: '0.00' }),
    );
    const historial = await api()
      .get('/api/historial')
      .set('Cookie', local.administrador)
      .query({ categoria: 'RESERVAS', accion: 'AMPLIACION_DE_RESERVA' })
      .expect(200);
    expect(historial.body.registros).toContainEqual(
      expect.objectContaining({
        sujeto: `Reserva ${codigo}`,
        importante: true,
      }),
    );
  });

  it('no ofrece ni cobra un turno que otra reserva tomó después de la cotización', async () => {
    al('18:55');
    await cotizar().expect(200);
    await reservar('19:00');
    await confirmar(pedidoDeLas19()).expect(409);
    await cotizar().expect(409);
    expect(await prisma.ampliacionDeReserva.count()).toBe(0);
  });

  it('vuelve a leer la tolerancia vigente y deja de ofrecerlo al superarla', async () => {
    al('19:01');
    const { body } = await api()
      .get('/api/ventana-de-llegada')
      .set('Cookie', local.administrador)
      .expect(200);
    await api()
      .put('/api/ventana-de-llegada')
      .set('Cookie', local.administrador)
      .send({
        minutosAntes: 30,
        minutosDespues: 1,
        versionLeida: body.vigente?.version ?? null,
      })
      .expect(200);
    await cotizar().expect(200);
    al('19:02');
    await confirmar(pedidoDeLas19()).expect(409);
    await cotizar().expect(409);
  });

  it('dos confirmaciones simultáneas cobran una sola vez y no agregan el turno siguiente', async () => {
    al('18:55');
    const respuestas = await Promise.all([
      confirmar(pedidoDeLas19()),
      confirmar(pedidoDeLas19()),
    ]);

    expect(respuestas.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      200, 409,
    ]);
    expect(await prisma.ampliacionDeReserva.count()).toBe(1);
    expect(
      await prisma.reserva.findUnique({ where: { codigo } }),
    ).toMatchObject({ fin: enLima(fecha, '20:00') });
  });

  it('un cierre abierto antes de ampliar no puede finalizar por error el nuevo turno', async () => {
    al('18:55');
    const cierre = `/api/recepcion/reservas/${codigo}/finalizacion`;
    const { body } = await api()
      .get(cierre)
      .set('Cookie', recepcion)
      .expect(200);
    await confirmar(pedidoDeLas19()).expect(200);
    await api()
      .post(cierre)
      .set('Cookie', recepcion)
      .send({ finVisto: body.fin })
      .expect(409);
    expect(
      await prisma.reserva.findUnique({ where: { codigo } }),
    ).toMatchObject({ estado: 'EN_JUEGO' });
  });

  it('exige sesión de recepción y rechaza cambios de precio, códigos inválidos y campos extra', async () => {
    await api().get(ruta()).expect(401);
    await api()
      .post(ruta())
      .set('Cookie', local.administrador)
      .send(pedidoDeLas19())
      .expect(403);
    await api()
      .get('/api/recepcion/reservas/99999999999/continuacion')
      .set('Cookie', recepcion)
      .expect(404);
    await confirmar({ ...pedidoDeLas19(), precio: '79.00' }).expect(409);
    await confirmar({
      ...pedidoDeLas19(),
      canchaId: local.canchas[1].id,
    }).expect(409);
    await confirmar({ ...pedidoDeLas19(), otroCampo: true }).expect(400);
    expect(await prisma.ampliacionDeReserva.count()).toBe(0);
  });
});
