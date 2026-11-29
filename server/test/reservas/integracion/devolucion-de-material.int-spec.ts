import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { RELOJ } from '../../../src/compartido/aplicacion/reloj.port';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeRecepcionista } from '../../compartido/soporte/sesiones-de-prueba';
import { enLima } from '../fabricas/local-de-reservas';
import { MANANA, prepararElLocal, unJugadorMas } from '../fabricas/local-listo';

describe('Devolución de material en reserva', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let local: Awaited<ReturnType<typeof prepararElLocal>>;
  let recepcion: string;
  let jugadorCookie: string;
  let momento: Date;
  let fecha: string;
  let titularId: number;
  let adicionalId: number;

  const api = () => request(app.getHttpServer());
  const consultar = (codigo: string, cookie = recepcion) =>
    api()
      .get(`/api/recepcion/reservas/${codigo}/material`)
      .set('Cookie', cookie);
  const entregar = (codigo: string, body: object, cookie = recepcion) =>
    api()
      .post(`/api/recepcion/reservas/${codigo}/material/entregas`)
      .set('Cookie', cookie)
      .send(body);
  const quitar = (codigo: string, id: number, cookie = recepcion) =>
    api()
      .delete(`/api/recepcion/reservas/${codigo}/material/entregas/${id}`)
      .set('Cookie', cookie);
  const devolver = (
    codigo: string,
    materiales: object[],
    decisionDelCargo?: 'ACEPTADO' | 'RECHAZADO',
    cookie = recepcion,
  ) =>
    api()
      .post(`/api/recepcion/reservas/${codigo}/material/devolucion`)
      .set('Cookie', cookie)
      .send({ materiales, decisionDelCargo });

  async function verificarHistorial(
    codigo: string,
    total: string,
    estado: string,
    decision?: string,
  ) {
    const { body } = await api()
      .get('/api/historial')
      .set('Cookie', local.administrador)
      .query({ categoria: 'RESERVAS', accion: 'DEVOLUCION_DE_MATERIAL' })
      .expect(200);
    const linea = (campo: string, despues: string) => ({
      campo,
      antes: null,
      despues,
    });
    expect(body.registros).toEqual([
      expect.objectContaining({
        categoria: 'RESERVAS',
        accion: 'DEVOLUCION_DE_MATERIAL',
        sujeto: `Reserva ${codigo}`,
        detalle: [
          linea('Total del cargo', `S/ ${total}`),
          linea('Estado del cargo', estado),
          ...(decision ? [linea('Decisión del cliente', decision)] : []),
        ],
      }),
    ]);
  }

  async function crearReservaConfirmada() {
    const { body } = await api()
      .post('/api/recepcion/reservas')
      .set('Cookie', recepcion)
      .send({
        titularId,
        canchaId: local.canchas[0].id,
        fecha,
        desde: '19:00',
        precio: '80.00',
        adelanto: '40.00',
        cobro: { monto: '40.00', metodo: 'EFECTIVO' },
      })
      .expect(201);
    return String(body.codigo);
  }

  async function pasarAEnJuego(codigo: string) {
    momento = enLima(fecha, '18:55');
    await api()
      .post(`/api/recepcion/reservas/${codigo}/check-in`)
      .set('Cookie', recepcion)
      .send({ monto: '40.00', metodo: 'EFECTIVO' })
      .expect(200);
  }

  beforeEach(async () => {
    fecha = MANANA();
    momento = enLima(fecha, '18:45');
    ({ app, prisma } = await crearAppDePrueba((modulo) =>
      modulo.overrideProvider(RELOJ).useValue({ ahora: () => momento }),
    ));
    await limpiarTablas(prisma);
    local = await prepararElLocal(app);
    recepcion = await sesionDeRecepcionista(app, local.administrador);
    jugadorCookie = await unJugadorMas(app, 1);
    titularId = (
      await prisma.usuario.findFirstOrThrow({ where: { rol: 'JUGADOR' } })
    ).id;
    const adicional = await api()
      .post('/api/adicionales')
      .set('Cookie', local.administrador)
      .send({ nombre: 'Chalecos', precio: '15.00' })
      .expect(201);
    adicionalId = Number(adicional.body.id);
  });

  afterEach(() => app.close());

  it('registra dos materiales afectados con sus notas y precios vigentes y deja el cargo pendiente sin pago', async () => {
    const codigo = await crearReservaConfirmada();
    await pasarAEnJuego(codigo);
    const { body: balon } = await api()
      .post('/api/adicionales')
      .set('Cookie', local.administrador)
      .send({ nombre: 'Balón de entrenamiento', precio: '22.00' })
      .expect(201);
    const balonId = Number(balon.id);
    await entregar(codigo, { adicionalId, cantidadEntregada: 4 }).expect(200);
    await entregar(codigo, {
      adicionalId: balonId,
      cantidadEntregada: 1,
    }).expect(200);
    await prisma.adicional.update({
      where: { id: adicionalId },
      data: { precio: '16.50' },
    });
    const { id: reservaId } = await prisma.reserva.findUniqueOrThrow({
      where: { codigo },
      select: { id: true },
    });
    const pagosAntes = await prisma.pago.count({ where: { reservaId } });
    const notaChalecos = 'a'.repeat(200);
    const notaBalon = 'El balón se retiró con una rotura.';
    const conteos = [
      { adicionalId, devueltasEnBuenEstado: 2, nota: notaChalecos },
      { adicionalId: balonId, devueltasEnBuenEstado: 0, nota: notaBalon },
    ];

    await devolver(codigo, conteos, 'RECHAZADO', jugadorCookie).expect(403);
    await devolver(
      codigo,
      [{ ...conteos[0], nota: notaChalecos + 'b' }, conteos[1]],
      'RECHAZADO',
    ).expect(400);
    await devolver(codigo, conteos).expect(400);
    expect(
      await prisma.devolucionDeMaterial.count({ where: { reservaId } }),
    ).toBe(0);

    const { body } = await devolver(codigo, conteos, 'RECHAZADO').expect(201);
    expect(body).toMatchObject({
      total: '55.00',
      estadoDelCargo: 'PENDIENTE',
      decisionDelCargo: 'RECHAZADO',
    });
    const guardada = await prisma.devolucionDeMaterial.findUniqueOrThrow({
      where: { reservaId },
      include: { materiales: { orderBy: { adicionalId: 'asc' } } },
    });
    expect(guardada.total.toFixed(2)).toBe('55.00');
    expect(guardada.estadoDelCargo).toBe('PENDIENTE');
    expect(guardada.decisionDelCargo).toBe('RECHAZADO');
    expect(
      guardada.materiales.map(({ precioPorUnidad, subtotal, ...material }) => ({
        ...material,
        precioPorUnidad: precioPorUnidad.toFixed(2),
        subtotal: subtotal.toFixed(2),
      })),
    ).toEqual([
      {
        reservaId,
        adicionalId,
        nombre: 'Chalecos',
        cantidadEntregada: 4,
        devueltasEnBuenEstado: 2,
        unidadesConCargo: 2,
        precioPorUnidad: '16.50',
        subtotal: '33.00',
        nota: notaChalecos,
      },
      {
        reservaId,
        adicionalId: balonId,
        nombre: 'Balón de entrenamiento',
        cantidadEntregada: 1,
        devueltasEnBuenEstado: 0,
        unidadesConCargo: 1,
        precioPorUnidad: '22.00',
        subtotal: '22.00',
        nota: notaBalon,
      },
    ]);
    expect(await prisma.pago.count({ where: { reservaId } })).toBe(pagosAntes);
    await verificarHistorial(
      codigo,
      '55.00',
      'Pendiente',
      'Rechazado por el cliente',
    );
    await devolver(codigo, conteos, 'RECHAZADO').expect(409);
    await entregar(codigo, { adicionalId, cantidadEntregada: 3 }).expect(409);
    await quitar(codigo, adicionalId).expect(409);
    const consulta = await consultar(codigo).expect(200);
    expect(consulta.body.puedeEditar).toBe(false);
  });

  it('registra total cero y ninguna nota si todo vuelve en buen estado', async () => {
    const codigo = await crearReservaConfirmada();
    await devolver(codigo, []).expect(409);
    await pasarAEnJuego(codigo);
    await entregar(codigo, { adicionalId, cantidadEntregada: 4 }).expect(200);
    await devolver(codigo, []).expect(400);
    await devolver(codigo, [{ adicionalId, devueltasEnBuenEstado: 5 }]).expect(
      400,
    );

    const { body } = await devolver(codigo, [
      { adicionalId, devueltasEnBuenEstado: 4 },
    ]).expect(201);
    expect(body).toMatchObject({
      total: '0.00',
      estadoDelCargo: 'SIN_CARGO',
      decisionDelCargo: null,
      materiales: [
        { adicionalId, unidadesConCargo: 0, subtotal: '0.00', nota: null },
      ],
    });
    expect(await prisma.devolucionDeMaterial.findFirstOrThrow()).toMatchObject({
      estadoDelCargo: 'SIN_CARGO',
      decisionDelCargo: null,
    });
    await verificarHistorial(codigo, '0.00', 'Sin cargo');
  });

  it('registra el cargo aceptado como pendiente, sin pago y con la nota opcional', async () => {
    const codigo = await crearReservaConfirmada();
    await pasarAEnJuego(codigo);
    await entregar(codigo, { adicionalId, cantidadEntregada: 1 }).expect(200);

    const pagosAntes = await prisma.pago.count();
    const { body } = await devolver(
      codigo,
      [{ adicionalId, devueltasEnBuenEstado: 0 }],
      'ACEPTADO',
    ).expect(201);
    expect(body).toMatchObject({
      estadoDelCargo: 'PENDIENTE',
      decisionDelCargo: 'ACEPTADO',
      materiales: [{ adicionalId, unidadesConCargo: 1, nota: null }],
    });
    expect(await prisma.devolucionDeMaterial.findFirstOrThrow()).toMatchObject({
      estadoDelCargo: 'PENDIENTE',
      decisionDelCargo: 'ACEPTADO',
    });
    expect(await prisma.pago.count()).toBe(pagosAntes);
    await verificarHistorial(
      codigo,
      '15.00',
      'Pendiente',
      'Aceptado por el cliente',
    );
  });
});
