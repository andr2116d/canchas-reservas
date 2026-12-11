import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { RELOJ } from '../../../src/compartido/aplicacion/reloj.port';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeRecepcionista } from '../../compartido/soporte/sesiones-de-prueba';
import { enLima } from '../fabricas/local-de-reservas';
import { MANANA, prepararElLocal, unJugadorMas } from '../fabricas/local-listo';

describe('Finalización anticipada con liberación de turnos sin empezar', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let local: Awaited<ReturnType<typeof prepararElLocal>>;
  let recepcion: string;
  let momento: Date;
  let fecha: string;
  let titularId: number;

  const api = () => request(app.getHttpServer());
  const ahora = (hora: string) => {
    momento = enLima(fecha, hora);
  };

  async function reservaEnJuegoDeTresHoras() {
    ahora('17:50');
    const { body } = await api()
      .post('/api/recepcion/reservas')
      .set('Cookie', recepcion)
      .send({
        titularId,
        canchaId: local.canchas[0].id,
        fecha,
        desde: '18:00',
        turnos: 3,
        precio: '240.00',
        adelanto: '120.00',
        cobro: { monto: '240.00', metodo: 'EFECTIVO' },
      })
      .expect(201);
    const codigo = String(body.codigo);
    await api()
      .post(`/api/recepcion/reservas/${codigo}/check-in`)
      .set('Cookie', recepcion)
      .send({})
      .expect(200);
    return codigo;
  }

  beforeEach(async () => {
    fecha = MANANA();
    ahora('17:00');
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
  });

  afterEach(() => app.close());

  it('libera las horas sin empezar, permite volver a reservarlas y deja rastro en el historial', async () => {
    const codigo = await reservaEnJuegoDeTresHoras();
    ahora('18:40');

    const revision = await api()
      .get(`/api/recepcion/reservas/${codigo}/finalizacion`)
      .set('Cookie', recepcion)
      .expect(200);
    expect(revision.body.turnosPorLiberar).toHaveLength(2);
    expect(revision.body.turnosPorLiberar[0].inicio).toBe(
      enLima(fecha, '19:00').toISOString(),
    );

    const cierre = await api()
      .post(`/api/recepcion/reservas/${codigo}/finalizacion`)
      .set('Cookie', recepcion)
      .send({
        liberarTurnos: true,
        liberarDesde: revision.body.turnosPorLiberar[0].inicio,
      })
      .expect(201);
    expect(cierre.body.turnosLiberados).toHaveLength(2);

    // La reserva mantiene su fin programado y contabilidad; solo se marcan liberados los 2 últimos turnos.
    const guardada = await prisma.reserva.findUniqueOrThrow({
      where: { codigo },
      include: { turnos: { orderBy: { inicio: 'asc' } } },
    });
    expect(guardada.estado).toBe('FINALIZADA');
    expect(guardada.fin).toEqual(enLima(fecha, '21:00'));
    expect(guardada.turnos.map((t) => t.liberadoEn !== null)).toEqual([
      false,
      true,
      true,
    ]);

    // La base impide deshacer una liberación.
    await expect(
      prisma.turnoDeReserva.update({
        where: { id: guardada.turnos[1].id },
        data: { liberadoEn: null },
      }),
    ).rejects.toThrow();

    // En disponibilidad, 19:00 y 20:00 ya salen disponibles y otra persona puede reservarlas.
    const mapa = await api()
      .get('/api/disponibilidad')
      .query({ fecha })
      .expect(200);
    const f5 = mapa.body.tipos.find(
      (tipo: { tipo: string }) => tipo.tipo === 'FUTBOL_5',
    );
    const estadoEn = (hora: string) =>
      f5.turnos
        .find((turno: { desde: string }) => turno.desde === hora)
        .canchas.find(
          (c: { canchaId: number }) => c.canchaId === local.canchas[0].id,
        ).estado;
    expect(estadoEn('18:00')).toBe('OCUPADO');
    expect(estadoEn('19:00')).toBe('DISPONIBLE');
    expect(estadoEn('20:00')).toBe('DISPONIBLE');

    await api()
      .post('/api/recepcion/reservas')
      .set('Cookie', recepcion)
      .send({
        titularId,
        canchaId: local.canchas[0].id,
        fecha,
        desde: '19:00',
        turnos: 2,
        precio: '160.00',
        adelanto: '80.00',
        cobro: { monto: '80.00', metodo: 'EFECTIVO' },
      })
      .expect(201);

    // El historial muestra la finalización anticipada como importante con las horas liberadas.
    const historial = await api()
      .get('/api/historial')
      .set('Cookie', local.administrador)
      .query({ categoria: 'RESERVAS', soloImportantes: 'true' })
      .expect(200);
    const registro = historial.body.registros.find(
      (item: { accion: string; sujeto: string }) =>
        item.accion === 'FINALIZACION' && item.sujeto === `Reserva ${codigo}`,
    );
    expect(registro).toBeDefined();
    expect(registro.detalle).toContainEqual({
      campo: 'Horas liberadas',
      antes: null,
      despues: '19:00 – 20:00 · 20:00 – 21:00',
    });
  });

  it('rechaza si empezó el primer turno mientras recepción confirmaba', async () => {
    const codigo = await reservaEnJuegoDeTresHoras();
    ahora('18:55');
    const revision = await api()
      .get(`/api/recepcion/reservas/${codigo}/finalizacion`)
      .set('Cookie', recepcion)
      .expect(200);

    // Pasan las 19:00 antes de confirmar: rechaza sin cerrar.
    ahora('19:05');
    await api()
      .post(`/api/recepcion/reservas/${codigo}/finalizacion`)
      .set('Cookie', recepcion)
      .send({
        liberarTurnos: true,
        liberarDesde: revision.body.turnosPorLiberar[0].inicio,
      })
      .expect(409);

    const aunEnJuego = await prisma.reserva.findUniqueOrThrow({
      where: { codigo },
    });
    expect(aunEnJuego.estado).toBe('EN_JUEGO');
  });

  it('dos cierres concurrentes con liberación dejan uno solo', async () => {
    const codigo = await reservaEnJuegoDeTresHoras();
    ahora('18:40');
    const cuerpo = {
      liberarTurnos: true,
      liberarDesde: enLima(fecha, '19:00').toISOString(),
    };

    const respuestas = await Promise.all([
      api()
        .post(`/api/recepcion/reservas/${codigo}/finalizacion`)
        .set('Cookie', recepcion)
        .send(cuerpo),
      api()
        .post(`/api/recepcion/reservas/${codigo}/finalizacion`)
        .set('Cookie', recepcion)
        .send(cuerpo),
    ]);

    expect(
      respuestas.map(({ status }) => status).sort((a, b) => a - b),
    ).toEqual([201, 409]);
  });

  it('bloquea accesos sin permiso y rechaza cuerpos malformados', async () => {
    const codigo = await reservaEnJuegoDeTresHoras();
    ahora('18:40');
    const sesionJugador = await unJugadorMas(app, 2);

    await api()
      .post(`/api/recepcion/reservas/${codigo}/finalizacion`)
      .send({ liberarTurnos: true })
      .expect(401);

    await api()
      .post(`/api/recepcion/reservas/${codigo}/finalizacion`)
      .set('Cookie', sesionJugador)
      .send({ liberarTurnos: true })
      .expect(403);

    await api()
      .post(`/api/recepcion/reservas/${codigo}/finalizacion`)
      .set('Cookie', recepcion)
      .send({ liberarTurnos: 'true' })
      .expect(400);

    await api()
      .post(`/api/recepcion/reservas/${codigo}/finalizacion`)
      .set('Cookie', recepcion)
      .send({ liberarTurnos: true, liberarDesde: '2026-12-11T19:00:00' })
      .expect(400);
  });
});
