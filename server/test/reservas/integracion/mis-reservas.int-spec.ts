import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { dentroDe } from '../../compartido/soporte/fechas-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { prepararElLocal, unJugadorMas } from '../fabricas/local-listo';
import { guardarReserva } from '../fabricas/reserva-de-prueba';

const aLas = (dias: number, hora: string) =>
  `${dentroDe(dias)}T${hora}:00-05:00`;

describe('Mis reservas', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let jugador: string;
  let jugadorId: number;
  let cancha: number;
  let balonId: number;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    const local = await prepararElLocal(app);
    cancha = local.canchas[0].id;
    balonId = local.balonId;
    jugador = await unJugadorMas(app, 1);
    jugadorId = (
      await prisma.usuario.findFirstOrThrow({ where: { rol: 'JUGADOR' } })
    ).id;
  });
  afterEach(() => app.close());

  const misReservas = (consulta: object = {}, cookie = jugador) =>
    request(app.getHttpServer())
      .get('/api/reservas')
      .query(consulta)
      .set('Cookie', cookie);
  const guardar = (
    inicio: string,
    estado?: Parameters<typeof guardarReserva>[1]['estado'],
  ) =>
    guardarReserva(prisma, {
      canchaId: cancha,
      inicio,
      estado,
      titularId: jugadorId,
    });

  it('reparte las reservas en Próximas y en Historial, cada una en su orden', async () => {
    const pasado = await guardar(aLas(-2, '19:00'), 'FINALIZADA');
    const lejana = await guardar(aLas(5, '19:00'));
    const cercana = await guardar(aLas(2, '19:00'));
    const cancelada = await guardar(aLas(-1, '19:00'), 'CANCELADA');

    const { body } = await misReservas().expect(200);

    expect(body.proximas.map((r: { codigo: string }) => r.codigo)).toEqual([
      cercana.codigo,
      lejana.codigo,
    ]);
    expect(body.historial).toMatchObject({
      total: 2,
      pagina: 1,
      porPagina: 10,
    });
    expect(
      body.historial.reservas.map((r: { codigo: string }) => r.codigo),
    ).toEqual([cancelada.codigo, pasado.codigo]);
  });

  it('un turno terminado sin cerrar y una pendiente vencida van al Historial', async () => {
    const sinCerrar = await guardar(aLas(-1, '10:00'), 'CONFIRMADA');
    await guardarReserva(prisma, {
      canchaId: cancha,
      inicio: aLas(3, '19:00'),
      estado: 'PENDIENTE_DE_PAGO',
      titularId: jugadorId,
      venceEn: new Date(Date.now() - 60_000),
    });

    const { body } = await misReservas().expect(200);

    expect(body.proximas).toEqual([]);
    expect(
      body.historial.reservas.map((r: { estado: string }) => r.estado).sort(),
    ).toEqual(['CONFIRMADA', 'EXPIRADA']);
    expect(
      body.historial.reservas.some(
        (r: { codigo: string }) => r.codigo === sinCerrar.codigo,
      ),
    ).toBe(true);
  });

  it('el saldo resta lo pagado del adelanto y del saldo, no el material', async () => {
    const reserva = await guardar(aLas(2, '19:00'));
    const registradoPorId = jugadorId;
    await prisma.pago.createMany({
      data: [
        {
          reservaId: reserva.id,
          concepto: 'ADELANTO',
          monto: '30.00',
          metodo: 'YAPE',
          numeroOperacion: '9001',
          registradoPorId,
          registradoEn: new Date(),
        },
        {
          reservaId: reserva.id,
          concepto: 'MATERIAL',
          monto: '35.00',
          metodo: 'EFECTIVO',
          registradoPorId,
          registradoEn: new Date(),
        },
      ],
    });

    const { body } = await misReservas().expect(200);

    expect(body.proximas[0]).toMatchObject({ precio: '60.00', saldo: '30.00' });
  });

  it('el Historial va de a 10 y responde la página pedida', async () => {
    for (let dia = 1; dia <= 11; dia += 1)
      await guardar(aLas(-dia, '19:00'), 'FINALIZADA');

    const { body } = await misReservas({ pagina: '2' }).expect(200);

    expect(body.historial).toMatchObject({ total: 11, pagina: 2 });
    expect(body.historial.reservas).toHaveLength(1);
  });

  it('nunca muestra reservas de otra persona', async () => {
    const otro = await unJugadorMas(app, 2);
    await guardar(aLas(2, '19:00'));

    const { body } = await misReservas({}, otro).expect(200);

    expect(body.proximas).toEqual([]);
    expect(body.historial.total).toBe(0);
  });

  it('dice la hora del server y cuándo cambia sola la lista', async () => {
    const reserva = await guardar(aLas(2, '19:00'));

    const { body } = await misReservas().expect(200);

    expect(new Date(body.ahora).getTime()).toBeLessThanOrEqual(Date.now());
    expect(body.proximoCambio).toBe(reserva.fin.toISOString());
  });

  describe('el detalle de una reserva', () => {
    const detalle = (codigo: string) =>
      request(app.getHttpServer())
        .get(`/api/reservas/${codigo}`)
        .set('Cookie', jugador)
        .expect(200);

    it('trae cada pago, lo pagado, el saldo y el cargo por material', async () => {
      const reserva = await guardar(aLas(-1, '19:00'), 'FINALIZADA');
      const registradoEn = new Date();
      await prisma.pago.create({
        data: {
          reservaId: reserva.id,
          concepto: 'ADELANTO',
          monto: '30.00',
          metodo: 'YAPE',
          numeroOperacion: '7001',
          registradoPorId: jugadorId,
          registradoEn,
        },
      });
      await prisma.devolucionDeMaterial.create({
        data: {
          reservaId: reserva.id,
          registradaPorId: jugadorId,
          registradaEn: registradoEn,
          total: '35.00',
          estadoDelCargo: 'PENDIENTE',
          decisionDelCargo: 'ACEPTADO',
          materiales: {
            create: [
              {
                adicionalId: balonId,
                nombre: 'Balón',
                cantidadEntregada: 1,
                devueltasEnBuenEstado: 0,
                unidadesConCargo: 1,
                precioPorUnidad: '35.00',
                subtotal: '35.00',
              },
            ],
          },
        },
      });

      const { body } = await detalle(reserva.codigo);

      expect(body).toMatchObject({
        pagos: [
          {
            concepto: 'ADELANTO',
            monto: '30.00',
            metodo: 'YAPE',
            fecha: registradoEn.toISOString(),
          },
        ],
        pagado: '30.00',
        saldo: '30.00',
        cargoPorMaterial: {
          total: '35.00',
          estado: 'POR_PAGAR',
          materiales: [
            {
              nombre: 'Balón',
              unidades: 1,
              precioPorUnidad: '35.00',
              subtotal: '35.00',
            },
          ],
        },
        ausencia: null,
        plazos: [],
        acciones: [],
      });
    });

    it('una ausencia que pagó el total retiene el adelanto y dice cuánto se devuelve', async () => {
      const reserva = await guardar(aLas(-1, '19:00'), 'AUSENTE');
      await prisma.pago.create({
        data: {
          reservaId: reserva.id,
          concepto: 'ADELANTO',
          monto: '60.00',
          metodo: 'EFECTIVO',
          registradoPorId: jugadorId,
          registradoEn: new Date(),
        },
      });

      const { body } = await detalle(reserva.codigo);

      expect(body.ausencia).toEqual({
        retenido: '30.00',
        porDevolver: '30.00',
      });
    });

    it('una devolución de material sin cargo no rompe el detalle ni muestra un cargo', async () => {
      const reserva = await guardar(aLas(-1, '19:00'), 'FINALIZADA');
      await prisma.devolucionDeMaterial.create({
        data: {
          reservaId: reserva.id,
          registradaPorId: jugadorId,
          registradaEn: new Date(),
          total: '0',
          estadoDelCargo: 'SIN_CARGO',
        },
      });

      const { body } = await detalle(reserva.codigo);

      expect(body.cargoPorMaterial).toBeNull();
    });

    it('dice desde y hasta cuándo se hace el check-in con la ventana que guardó la reserva', async () => {
      const reserva = await guardar(aLas(3, '19:00'), 'CONFIRMADA');
      const ventana = await prisma.ventanaDeLlegada.create({
        data: { minutosAntes: 20, minutosDespues: 10, guardadoPorId: jugadorId },
      });
      await prisma.reserva.update({
        where: { id: reserva.id },
        data: { ventanaDeLlegadaId: ventana.id },
      });

      const { body } = await detalle(reserva.codigo);

      const inicio = new Date(aLas(3, '19:00')).getTime();
      expect(body.llegada).toEqual({
        desde: new Date(inicio - 20 * 60_000).toISOString(),
        hasta: new Date(inicio + 10 * 60_000).toISOString(),
      });
    });

    it('una confirmada por jugar muestra su regla y ofrece cancelar', async () => {
      const reserva = await guardar(aLas(3, '19:00'), 'CONFIRMADA');

      const { body } = await detalle(reserva.codigo);

      expect(body.acciones).toEqual(['CANCELAR']);
      expect(body.plazos.length).toBeGreaterThan(0);
    });
  });
});
