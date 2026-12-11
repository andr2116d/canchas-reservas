import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import {
  subirEvidenciaDePrueba,
  unaCapturaPngUnica,
} from '../../compartido/soporte/evidencia-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import {
  sesionDeJugador,
  sesionDeRecepcionista,
} from '../../compartido/soporte/sesiones-de-prueba';
import { MANANA, prepararElLocal } from '../../reservas/fabricas/local-listo';

describe('Evidencias en S3 y conciliación de pagos digitales (integración y seguridad)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let adminCookie: string;
  let recepcionCookie: string;
  let jugadorCookie: string;
  let clienteId: number;
  let canchaId: number;
  let fecha: string;

  beforeAll(async () => {
    ({ app, prisma } = await crearAppDePrueba());
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    await limpiarTablas(prisma);
    const local = await prepararElLocal(app);
    adminCookie = local.administrador;
    recepcionCookie = await sesionDeRecepcionista(app, adminCookie);
    jugadorCookie = await sesionDeJugador(app);
    const jugador = await prisma.usuario.findFirstOrThrow({
      where: { rol: 'JUGADOR' },
    });
    clienteId = jugador.id;
    canchaId = local.canchas[0].id;
    fecha = MANANA();
  });

  const api = () => request(app.getHttpServer());

  it('protege subida, descarga y verificación: 401 sin sesión, 403 por rol e ids fuera de rango en 404', async () => {
    const png = unaCapturaPngUnica().toString('base64');
    await api().post('/api/recepcion/evidencias-de-pago').send({ imagenBase64: png }).expect(401);
    await api().get('/api/recepcion/pagos/1/evidencia').expect(401);
    await api().get('/api/administracion/caja/pagos-digitales').expect(401);

    await api().post('/api/recepcion/evidencias-de-pago').set('Cookie', jugadorCookie).send({ imagenBase64: png }).expect(403);
    await api().get('/api/recepcion/pagos/1/evidencia').set('Cookie', jugadorCookie).expect(403);
    await api().get('/api/administracion/caja/pagos-digitales').set('Cookie', recepcionCookie).expect(403);
    await api().post('/api/administracion/caja/pagos-digitales/1/verificacion').set('Cookie', recepcionCookie).send({ estado: 'VERIFICADO' }).expect(403);

    await api().get('/api/recepcion/pagos/999999999999/evidencia').set('Cookie', adminCookie).expect(404);
    await api().post('/api/administracion/caja/pagos-digitales/abc/verificacion').set('Cookie', adminCookie).send({ estado: 'VERIFICADO' }).expect(404);
  });

  it('rechaza archivos que no son JPEG, PNG o WebP aunque traigan prefijo engañoso', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    const res = await api()
      .post('/api/recepcion/evidencias-de-pago')
      .set('Cookie', recepcionCookie)
      .send({ imagenBase64: `data:image/png;base64,${svg.toString('base64')}` })
      .expect(400);

    expect(res.body.errores.imagenBase64).toMatch(/JPEG, PNG o WebP/i);
  });

  it('asocia la evidencia cifrada en S3 al cobro Yape, bloquea reutilizarla y permite conciliarla en caja', async () => {
    const evidencia = await subirEvidenciaDePrueba(app, recepcionCookie);
    await api()
      .post('/api/recepcion/reservas')
      .set('Cookie', recepcionCookie)
      .send({
        canchaId,
        fecha,
        desde: '16:00',
        titularId: clienteId,
        precio: '60.00',
        adelanto: '30.00',
        cobro: {
          monto: '30.00',
          metodo: 'YAPE',
          numeroOperacion: '87654321',
          evidenciaId: evidencia.id,
        },
      })
      .expect(201);

    // Reutilizar la misma imagen en otra subida responde 409.
    await api()
      .post('/api/recepcion/evidencias-de-pago')
      .set('Cookie', recepcionCookie)
      .send({ imagenBase64: evidencia.bytes.toString('base64') })
      .expect(409);

    const listado = await api()
      .get('/api/administracion/caja/pagos-digitales?estado=PENDIENTE')
      .set('Cookie', adminCookie)
      .expect(200);
    expect(listado.body.resumen).toEqual({ pendientes: 1, verificados: 0, observados: 0 });
    expect(listado.body.pagos[0]).toMatchObject({
      metodo: 'YAPE',
      numeroOperacion: '87654321',
      tieneEvidencia: true,
      estadoDeVerificacion: 'PENDIENTE',
    });

    const pagoId = listado.body.pagos[0].id;
    const descarga = await api()
      .get(`/api/recepcion/pagos/${pagoId}/evidencia`)
      .set('Cookie', adminCookie)
      .expect(200);
    expect(descarga.headers['cache-control']).toBe('no-store');
    expect(descarga.headers['x-content-type-options']).toBe('nosniff');
    expect(Buffer.from(descarga.body).equals(evidencia.bytes)).toBe(true);

    // Observar exige motivo.
    await api()
      .post(`/api/administracion/caja/pagos-digitales/${pagoId}/verificacion`)
      .set('Cookie', adminCookie)
      .send({ estado: 'OBSERVADO', observacion: '' })
      .expect(400);

    await api()
      .post(`/api/administracion/caja/pagos-digitales/${pagoId}/verificacion`)
      .set('Cookie', adminCookie)
      .send({ estado: 'OBSERVADO', observacion: 'No figura en estado de cuenta.' })
      .expect(201);

    await api()
      .post(`/api/administracion/caja/pagos-digitales/${pagoId}/verificacion`)
      .set('Cookie', adminCookie)
      .send({ estado: 'VERIFICADO', observacion: 'Confirmado en Yape empresa.' })
      .expect(201);

    const despues = await api()
      .get('/api/administracion/caja/pagos-digitales?estado=VERIFICADO')
      .set('Cookie', adminCookie)
      .expect(200);
    expect(despues.body.resumen).toEqual({ pendientes: 0, verificados: 1, observados: 0 });
  });

  it('bajo concurrencia dos cobros a la vez no pueden usar la misma captura SHA-256', async () => {
    const imagen = unaCapturaPngUnica();
    const ev1 = await subirEvidenciaDePrueba(app, recepcionCookie, imagen);
    const ev2 = await subirEvidenciaDePrueba(app, recepcionCookie, imagen);

    const [a, b] = await Promise.all([
      api()
        .post('/api/recepcion/reservas')
        .set('Cookie', recepcionCookie)
        .send({
          canchaId,
          fecha,
          desde: '16:00',
          titularId: clienteId,
          precio: '60.00',
          adelanto: '30.00',
          cobro: { monto: '30.00', metodo: 'YAPE', numeroOperacion: '11112222', evidenciaId: ev1.id },
        }),
      api()
        .post('/api/recepcion/reservas')
        .set('Cookie', recepcionCookie)
        .send({
          canchaId,
          fecha,
          desde: '17:00',
          titularId: clienteId,
          precio: '60.00',
          adelanto: '30.00',
          cobro: { monto: '30.00', metodo: 'YAPE', numeroOperacion: '33334444', evidenciaId: ev2.id },
        }),
    ]);

    expect([a.status, b.status].sort((x, y) => x - y)).toEqual([201, 400]);
  });
});
