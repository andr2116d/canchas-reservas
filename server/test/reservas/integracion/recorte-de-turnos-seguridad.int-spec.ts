import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { RELOJ } from '../../../src/compartido/aplicacion/reloj.port';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeRecepcionista } from '../../compartido/soporte/sesiones-de-prueba';
import { enLima } from '../fabricas/local-de-reservas';
import { MANANA, prepararElLocal, unJugadorMas } from '../fabricas/local-listo';

describe('Seguridad y concurrencia al quitar turnos', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let recepcion: string;
  let codigo: string;

  const api = () => request(app.getHttpServer());

  beforeEach(async () => {
    const fecha = MANANA();
    const momento = enLima(fecha, '17:40');
    ({ app, prisma } = await crearAppDePrueba((modulo) =>
      modulo.overrideProvider(RELOJ).useValue({ ahora: () => momento }),
    ));
    await limpiarTablas(prisma);
    const local = await prepararElLocal(app);
    recepcion = await sesionDeRecepcionista(app, local.administrador);
    await unJugadorMas(app, 1);
    const titularId = (
      await prisma.usuario.findFirstOrThrow({ where: { rol: 'JUGADOR' } })
    ).id;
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
        cobro: { monto: '120.00', metodo: 'EFECTIVO' },
      })
      .expect(201);
    codigo = String(body.codigo);
  });

  afterEach(() => app.close());

  it('bloquea accesos sin permiso, datos inválidos y serializa dos recortes simultáneos', async () => {
    const sesionJugador = await unJugadorMas(app, 2);

    await api()
      .post(`/api/recepcion/reservas/${codigo}/quitar-turnos`)
      .send({ cantidad: 1, totalADevolver: '0.00', retenido: '40.00' })
      .expect(401);

    await api()
      .post(`/api/recepcion/reservas/${codigo}/quitar-turnos`)
      .set('Cookie', sesionJugador)
      .send({ cantidad: 1, totalADevolver: '0.00', retenido: '40.00' })
      .expect(403);

    await api()
      .post(`/api/recepcion/reservas/${codigo}/quitar-turnos`)
      .set('Cookie', recepcion)
      .send({ cantidad: 0, totalADevolver: '0.00', retenido: '40.00' })
      .expect(400);

    await api()
      .get('/api/recepcion/reservas/ZZZZZZ/quitar-turnos')
      .set('Cookie', recepcion)
      .expect(404);

    const respuestas = await Promise.all([
      api()
        .post(`/api/recepcion/reservas/${codigo}/quitar-turnos`)
        .set('Cookie', recepcion)
        .send({ cantidad: 2, totalADevolver: '0.00', retenido: '80.00' }),
      api()
        .post(`/api/recepcion/reservas/${codigo}/quitar-turnos`)
        .set('Cookie', recepcion)
        .send({ cantidad: 2, totalADevolver: '0.00', retenido: '80.00' }),
    ]);
    expect(
      respuestas.map(({ status }) => status).sort((a, b) => a - b),
    ).toEqual([200, 409]);
  });
});
