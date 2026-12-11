import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { RELOJ } from '../../../src/compartido/aplicacion/reloj.port';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeRecepcionista } from '../../compartido/soporte/sesiones-de-prueba';
import { enLima } from '../fabricas/local-de-reservas';
import { MANANA, prepararElLocal, unJugadorMas } from '../fabricas/local-listo';

describe('Llegada tarde en reservas de varios turnos', () => {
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
  /** Avanza el reloj manteniendo activa la sesión del personal (vence tras 2 h sin actividad). */
  async function avanzarA(hora: string) {
    ahora('18:45');
    await api().get('/api/cuenta').set('Cookie', recepcion).expect(200);
    ahora(hora);
  }

  async function reservarTresHoras(canchaId = local.canchas[0].id) {
    const { body } = await api()
      .post('/api/recepcion/reservas')
      .set('Cookie', recepcion)
      .send({
        titularId,
        canchaId,
        fecha,
        desde: '18:00',
        turnos: 3,
        precio: '240.00',
        adelanto: '120.00',
        cobro: { monto: '120.00', metodo: 'EFECTIVO' },
      })
      .expect(201);
    return String(body.codigo);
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

  it('permite hacer check-in hasta la tolerancia del último turno y cobra las horas pasadas igual', async () => {
    const codigo = await reservarTresHoras();

    // De 18:00 a 21:00 con 15 min de tolerancia: último turno empieza a las 20:00 → check-in hasta las 20:15.
    await avanzarA('20:10');
    const delDia = await api()
      .get('/api/agenda')
      .set('Cookie', recepcion)
      .query({ fecha })
      .expect(200);
    expect(delDia.body.turnos[0]).toMatchObject({
      codigo,
      sinLlegar: false,
      acciones: expect.arrayContaining(['CHECK_IN']),
    });

    const ausenciaAntes = await api()
      .post(`/api/reservas/${codigo}/ausencia`)
      .set('Cookie', recepcion)
      .expect(409);
    expect(ausenciaAntes.body.message).toContain('desde las 20:15');

    const checkIn = await api()
      .post(`/api/recepcion/reservas/${codigo}/check-in`)
      .set('Cookie', recepcion)
      .send({ monto: '120.00', metodo: 'EFECTIVO' })
      .expect(200);
    expect(checkIn.body.tipo).toBe('realizado');

    const guardada = await prisma.reserva.findUniqueOrThrow({
      where: { codigo },
      include: { pagos: true },
    });
    expect(guardada.estado).toBe('EN_JUEGO');
    expect(
      guardada.pagos.reduce((suma, p) => suma + Number(p.monto), 0),
    ).toBe(240);
  });

  it('pasada la tolerancia del último turno rechaza el check-in y habilita marcar ausente', async () => {
    const codigo = await reservarTresHoras();

    await avanzarA('20:16');
    const checkIn = await api()
      .post(`/api/recepcion/reservas/${codigo}/check-in`)
      .set('Cookie', recepcion)
      .send({ monto: '120.00', metodo: 'EFECTIVO' })
      .expect(409);
    expect(checkIn.body.message).toContain('17:30 a 20:15');

    const ausencia = await api()
      .post(`/api/reservas/${codigo}/ausencia`)
      .set('Cookie', recepcion)
      .expect(200);
    expect(ausencia.body.tipo).toBe('marcada');
  });
});
