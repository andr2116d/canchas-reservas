import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { momentoEnLima } from '../../../src/compartido/dominio/momento-en-lima';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { dentroDe } from '../../compartido/soporte/fechas-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import {
  prepararElLocal,
  unJugadorMas,
} from '../../reservas/fabricas/local-listo';

describe('Consultar el dashboard en Postgres', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await crearAppDePrueba());
  });
  afterAll(() => app?.close());
  beforeEach(() => limpiarTablas(prisma));

  it('cruza el saldo de cada turno con sus pagos, agrupa el cobro por fecha y separa el redondeo en efectivo', async () => {
    const { administrador, canchas } = await prepararElLocal(app);
    await unJugadorMas(app, 1);
    const titular = await prisma.usuario.findFirstOrThrow({
      where: { rol: 'JUGADOR' },
    });
    const regla = await prisma.reglaDeCancelacion.findFirstOrThrow();
    const hoy = dentroDe(0);
    const ayer = dentroDe(-1);
    const manana = dentroDe(1);
    const crearTurno = (codigo: string, fecha: string) =>
      prisma.reserva.create({
        data: {
          codigo,
          canchaId: canchas[0].id,
          titularId: titular.id,
          creadaPorId: regla.guardadaPorId,
          inicio: momentoEnLima(fecha, '00:00'),
          fin: momentoEnLima(fecha, '01:00'),
          estado: 'CONFIRMADA',
          precio: 60,
          adelanto: 30,
          porcentajeDeAdelanto: 50,
          reglaDeCancelacionId: regla.id,
          canal: 'RECEPCION',
          turnos: {
            create: [
              {
                inicio: momentoEnLima(fecha, '00:00'),
                fin: momentoEnLima(fecha, '01:00'),
                precio: 60,
                adelanto: 30,
              },
            ],
          },
        },
      });
    const dentro = await crearTurno('REP223', hoy);
    const fuera = await crearTurno('REP224', manana);
    const datosDePago = {
      metodo: 'EFECTIVO',
      registradoPorId: regla.guardadaPorId,
    } as const;
    await prisma.pago.createMany({
      data: [
        {
          ...datosDePago,
          reservaId: dentro.id,
          concepto: 'ADELANTO',
          monto: 30,
          registradoEn: momentoEnLima(ayer, '23:59'),
        },
        {
          ...datosDePago,
          reservaId: dentro.id,
          concepto: 'MATERIAL',
          monto: 12.5,
          registradoEn: momentoEnLima(hoy, '12:00'),
        },
        {
          ...datosDePago,
          reservaId: fuera.id,
          concepto: 'ADELANTO',
          monto: 40,
          registradoEn: momentoEnLima(hoy, '00:00'),
        },
        // En efectivo se recibieron 19.90 por un saldo de 19.95.
        {
          ...datosDePago,
          reservaId: fuera.id,
          concepto: 'SALDO',
          monto: 19.95,
          redondeo: 0.05,
          registradoEn: momentoEnLima(hoy, '13:00'),
        },
      ],
    });

    const consultar = (indicador: string) =>
      request(app.getHttpServer())
        .get('/api/administracion/reportes/dashboard')
        .set('Cookie', administrador)
        .query({ indicador })
        .expect(200);
    const { body } = await consultar('saldo-por-cobrar');
    expect(body).toMatchObject({
      periodo: 'hoy',
      desde: hoy,
      hasta: hoy,
      totales: {
        'turnos-programados': 1,
        'ingreso-proyectado': 6000,
        'saldo-por-cobrar': 3000,
        'ingreso-cobrado': 5990,
        'cargos-material': 1250,
        'redondeo-a-favor': 5,
      },
      detalle: {
        indicador: 'saldo-por-cobrar',
        reservas: [{ codigo: dentro.codigo, aporte: 3000 }],
      },
    });
    const cobrado = await consultar('ingreso-cobrado');
    expect(cobrado.body.detalle.reservas).toMatchObject([
      { codigo: fuera.codigo, aporte: 5990 },
    ]);
    const redondeo = await consultar('redondeo-a-favor');
    expect(redondeo.body.detalle.reservas).toMatchObject([
      { codigo: fuera.codigo, aporte: 5 },
    ]);
  });
});
