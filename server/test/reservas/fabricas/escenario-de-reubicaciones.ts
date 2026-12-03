import request from 'supertest';
import { unaCanchaValida } from '../../canchas/fabricas/datos-cancha';
import { cookieDe } from '../../compartido/soporte/cookie-de-sesion';
import { iniciarSesion } from '../../compartido/soporte/sesiones-de-prueba';
import { usarEscenarioDeAusencias } from './escenario-de-ausencias';

export const MOTIVO = 'Se rompió el arco de la Cancha 1.';

type Base = ReturnType<typeof usarEscenarioDeAusencias>;

/** Crea canchas nuevas y devuelve su id, en el mismo orden. */
async function crearCanchas(
  { e, api }: Base,
  canchas: Parameters<typeof unaCanchaValida>[0][],
): Promise<number[]> {
  const { body } = await api()
    .post('/api/canchas')
    .set('Cookie', e.local.administrador)
    .send({ canchas: canchas.map((datos) => unaCanchaValida(datos)) })
    .expect(201);
  return (body as { id: number }[]).map(({ id }) => id);
}

/** Un bloqueo de emergencia ya creado; `liberadoEn` es cuándo se liberó, si se liberó. */
async function bloquear(
  { e, enLima }: Base,
  canchaId: number,
  rango: { desde: string; hasta: string; liberadoEn?: Date },
) {
  const admin = await e.prisma.usuario.findFirstOrThrow({
    where: { rol: 'ADMINISTRADOR' },
  });
  return e.prisma.bloqueoDeCancha.create({
    data: {
      canchaId,
      tipo: 'EMERGENCIA',
      motivo: 'Se cortó la luz.',
      inicio: enLima(rango.desde),
      fin: enLima(rango.hasta),
      liberadoEn: rango.liberadoEn,
      creadoPorId: admin.id,
    },
  });
}

interface TurnoDelMapa {
  desde: string;
  canchas: { canchaId: number; estado: string }[];
}

/** El estado de cada cancha de fútbol 5 en el mapa que ve cualquiera, para el turno de esa hora. */
async function estadoEnElMapa({ e, api }: Base, desde: string) {
  const { body } = await api()
    .get('/api/disponibilidad')
    .query({ fecha: e.fecha })
    .expect(200);
  const tipos = body.tipos as { tipo: string; turnos?: TurnoDelMapa[] }[];
  const turno = tipos
    .find(({ tipo }) => tipo === 'FUTBOL_5')!
    .turnos!.find((otro) => otro.desde === desde)!;
  return new Map(
    turno.canchas.map(({ canchaId, estado }) => [canchaId, estado]),
  );
}

/** Más canchas y bloqueos, sin pasar por las pantallas de configuración. */
function atajosDeLasCanchas(base: Base) {
  return {
    crearCanchas: (...canchas: Parameters<typeof unaCanchaValida>[0][]) =>
      crearCanchas(base, canchas),
    bloquear: (
      canchaId: number,
      desde: string,
      hasta: string,
      cambios: { liberadoEn?: Date } = {},
    ) => bloquear(base, canchaId, { desde, hasta, ...cambios }),
    estadoEnElMapa: (desde: string) => estadoEnElMapa(base, desde),
  };
}

/** Un turno de una hora con el adelanto cobrado por recepción (de noche S/ 80, de día S/ 60). */
async function reservarEnRecepcion(
  { e }: Base,
  {
    canchaId = e.local.canchas[0].id,
    desde = '19:00',
    titularId = e.titularId,
  },
): Promise<string> {
  const [precio, adelanto] =
    desde >= '18:00' ? ['80.00', '40.00'] : ['60.00', '30.00'];
  const { body } = await request(e.app.getHttpServer())
    .post('/api/recepcion/reservas')
    .set('Cookie', e.recepcion)
    .send({
      titularId,
      canchaId,
      fecha: e.fecha,
      desde,
      precio,
      adelanto,
      cobro: { monto: adelanto, metodo: 'EFECTIVO' },
    })
    .expect(201);
  return String(body.codigo);
}

/** El turno de las 19:00 que un jugador separa por la web: queda pendiente de pago. */
async function reservarComoJugador(
  { e, api }: Base,
  cookie: string,
  canchaId: number,
): Promise<string> {
  const { body } = await api()
    .post('/api/reservas')
    .set('Cookie', cookie)
    .send({
      canchaId,
      fecha: e.fecha,
      desde: '19:00',
      precio: '80.00',
      adelanto: '40.00',
      adicionales: [],
    })
    .expect(201);
  return String(body.codigo);
}

/** Reservas de recepción (con el adelanto cobrado) y de jugadores (pendientes de pago). */
function atajosDeLasReservas(base: Base) {
  const { e, api } = base;
  const cookieDelTitular = async () =>
    cookieDe(await iniciarSesion(e.app, 'jugador.1@gmail.com', 'pichanga10'));
  return {
    cookieDelTitular,
    reservarEn: (
      datos: { canchaId?: number; desde?: string; titularId?: number } = {},
    ) => reservarEnRecepcion(base, datos),
    reservarPendiente: (cookie: string, canchaId: number) =>
      reservarComoJugador(base, cookie, canchaId),
    /** La reserva como la ve su titular (el jugador número 1 del escenario). */
    suReserva: async (codigo: string) => {
      // La sesión se abre antes de armar la consulta: supertest cierra el servidor al terminar cada una.
      const cookie = await cookieDelTitular();
      return (
        await api()
          .get(`/api/reservas/${codigo}`)
          .set('Cookie', cookie)
          .expect(200)
      ).body;
    },
  };
}

/** Pedir las opciones, reubicar y leer lo que quedó guardado. */
function atajosDeLaReubicacion({ e, api }: Base) {
  const ruta = (codigo: string) =>
    `/api/recepcion/reservas/${codigo}/reubicacion`;
  return {
    rutaDeLaReubicacion: ruta,
    opciones: (codigo: string, cookie = e.recepcion) =>
      api().get(ruta(codigo)).set('Cookie', cookie),
    reubicar: (codigo: string, datos: object = {}, cookie = e.recepcion) =>
      api().post(ruta(codigo)).set('Cookie', cookie).send(datos),
    reubicacionesGuardadas: (codigo: string) =>
      e.prisma.reubicacionDeReserva.findMany({
        where: { reserva: { codigo } },
        orderBy: { id: 'asc' },
      }),
  };
}

/**
 * El escenario de la ausencia (mañana a las 18:27, una recepcionista, un titular y el reloj en
 * manos de la prueba) con más canchas, reservas en cualquiera de ellas y atajos a la reubicación.
 * Cancha 1 y Cancha 2 vienen del local; las otras se crean con `crearCanchas`.
 */
export function usarEscenarioDeReubicaciones() {
  const base = usarEscenarioDeAusencias();
  return {
    ...base,
    MOTIVO,
    ...atajosDeLasCanchas(base),
    ...atajosDeLasReservas(base),
    ...atajosDeLaReubicacion(base),
  };
}
