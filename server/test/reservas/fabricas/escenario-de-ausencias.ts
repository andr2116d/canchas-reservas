import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { RELOJ } from '../../../src/compartido/aplicacion/reloj.port';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeRecepcionista } from '../../compartido/soporte/sesiones-de-prueba';
import { enLima } from './local-de-reservas';
import { MANANA, prepararElLocal, unJugadorMas } from './local-listo';

export const MOTIVO = 'El cliente llegó y esperaba en la puerta.';

export interface Escenario {
  app: NestExpressApplication;
  prisma: PrismaService;
  local: Awaited<ReturnType<typeof prepararElLocal>>;
  recepcion: string;
  momento: Date;
  fecha: string;
  titularId: number;
}

/** Mañana a las 18:27, con una recepcionista, un titular y el reloj en manos de la prueba. */
function prepararCadaPrueba(e: Escenario) {
  beforeEach(async () => {
    e.fecha = MANANA();
    e.momento = enLima(e.fecha, '18:27');
    ({ app: e.app, prisma: e.prisma } = await crearAppDePrueba((modulo) =>
      modulo.overrideProvider(RELOJ).useValue({ ahora: () => e.momento }),
    ));
    await limpiarTablas(e.prisma);
    e.local = await prepararElLocal(e.app);
    e.recepcion = await sesionDeRecepcionista(e.app, e.local.administrador);
    await unJugadorMas(e.app, 1);
    e.titularId = (
      await e.prisma.usuario.findFirstOrThrow({ where: { rol: 'JUGADOR' } })
    ).id;
  });
  afterEach(() => e.app.close());
}

/** Marcar, consultar y corregir una ausencia, y el check-in que compite con ella. */
function atajosDeLaAusencia(e: Escenario) {
  const api = () => request(e.app.getHttpServer());
  const ruta = (codigo: string) => `/api/reservas/${codigo}/ausencia`;
  return {
    api,
    ruta,
    consultar: (codigo: string, cookie = e.recepcion) =>
      api().get(ruta(codigo)).set('Cookie', cookie),
    marcar: (codigo: string, cookie = e.recepcion) =>
      api().post(ruta(codigo)).set('Cookie', cookie).send({}),
    corregir: (
      codigo: string,
      datos: object = { motivo: MOTIVO },
      cookie = e.local.administrador,
    ) =>
      api()
        .post(`${ruta(codigo)}/correccion`)
        .set('Cookie', cookie)
        .send(datos),
    checkIn: (codigo: string, pago: object = {}) =>
      api()
        .post(`/api/recepcion/reservas/${codigo}/check-in`)
        .set('Cookie', e.recepcion)
        .send(pago),
  };
}

/** Lo que queda a la vista: la agenda, la fila de la reserva y el historial. */
function atajosDeLoRegistrado(e: Escenario) {
  const api = () => request(e.app.getHttpServer());
  return {
    turnoEnLaAgenda: async (cookie = e.recepcion) =>
      (
        await api()
          .get('/api/agenda')
          .set('Cookie', cookie)
          .query({ fecha: e.fecha })
          .expect(200)
      ).body.turnos[0],
    fila: (codigo: string) =>
      e.prisma.reserva.findUniqueOrThrow({
        where: { codigo },
        include: { pagos: true, ausencias: { orderBy: { id: 'asc' } } },
      }),
    historial: async (accion: string) =>
      (
        await api()
          .get('/api/historial')
          .set('Cookie', e.local.administrador)
          .query({ categoria: 'RESERVAS', accion })
          .expect(200)
      ).body.registros,
  };
}

/** El reloj, la reserva de prueba y otro jugador. */
function atajosDelLocal(e: Escenario) {
  return {
    /** Mueve el reloj y mantiene vivas las sesiones, que vencen por inactividad. */
    ahora: async (hora: string) => {
      e.momento = enLima(e.fecha, hora);
      await e.prisma.sesion.updateMany({
        data: {
          ultimaActividadEn: e.momento,
          expiraEn: enLima(e.fecha, '23:59'),
        },
      });
    },
    /** Un turno de 19:00 a 20:00 con S/ 40 de adelanto: la tolerancia de 15 minutos termina a las 19:15. */
    reservar: async () => {
      const { body } = await request(e.app.getHttpServer())
        .post('/api/recepcion/reservas')
        .set('Cookie', e.recepcion)
        .send({
          titularId: e.titularId,
          canchaId: e.local.canchas[0].id,
          fecha: e.fecha,
          desde: '19:00',
          precio: '80.00',
          adelanto: '40.00',
          cobro: { monto: '40.00', metodo: 'EFECTIVO' },
        })
        .expect(201);
      return String(body.codigo);
    },
    unJugador: () => unJugadorMas(e.app, 2),
    enLima: (hora: string) => enLima(e.fecha, hora),
  };
}

/** Registra su propio `beforeEach` y `afterEach`; las pruebas usan sus atajos a la API. */
export function usarEscenarioDeAusencias() {
  const e = {} as Escenario;
  prepararCadaPrueba(e);
  return {
    e,
    ...atajosDeLaAusencia(e),
    ...atajosDeLoRegistrado(e),
    ...atajosDelLocal(e),
  };
}
