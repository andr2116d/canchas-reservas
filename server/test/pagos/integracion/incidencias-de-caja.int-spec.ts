import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { EmitirComprobantesUseCase } from '../../../src/modulos/comprobantes/aplicacion/emitir-comprobantes.use-case';
import { SUNAT } from '../../../src/modulos/comprobantes/aplicacion/sunat.port';
import { PASARELA_DE_PAGOS } from '../../../src/modulos/pagos/aplicacion/pasarela-de-pagos.port';
import { DemostracionPasarelaDePagosAdapter } from '../../../src/modulos/pagos/infraestructura/pasarela/demostracion-pasarela-de-pagos.adapter';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeRecepcionista } from '../../compartido/soporte/sesiones-de-prueba';
import { unosDatosDelLocal } from '../../datos-del-local/fabricas/datos-del-local-validos';
import { unaParte } from '../fabricas/parte-del-pago';
import { escenarioDeCancelacion } from '../../reservas/fabricas/reserva-para-cancelar';
import { SunatDePrueba } from '../../comprobantes/dobles/comprobantes-en-memoria';

describe('Pagos y comprobantes con problemas en caja', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let sunat: SunatDePrueba;
  let pasarela: DemostracionPasarelaDePagosAdapter;
  let escenario: Awaited<ReturnType<typeof escenarioDeCancelacion>>;
  let admin: string;
  let reserva: { id: number; codigo: string };

  beforeEach(async () => {
    sunat = new SunatDePrueba();
    pasarela = new DemostracionPasarelaDePagosAdapter();
    ({ app, prisma } = await crearAppDePrueba((c) =>
      c
        .overrideProvider(SUNAT)
        .useValue(sunat)
        .overrideProvider(PASARELA_DE_PAGOS)
        .useValue(pasarela),
    ));
    await limpiarTablas(prisma);
    escenario = await escenarioDeCancelacion(app, prisma);
    admin = escenario.local.administrador;
    await api()
      .put('/api/datos-del-local')
      .set('Cookie', admin)
      .send({ ...unosDatosDelLocal(), versionLeida: null })
      .expect(200);
    reserva = await escenario.reservaEn(72, 'PENDIENTE_DE_PAGO');
  });
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());
  const pagar = () =>
    api()
      .post(`/api/reservas/${reserva.codigo}/pago`)
      .set('Cookie', escenario.jugador)
      .send(unaParte())
      .expect(200);

  async function crearDevolucionFallida() {
    await pagar();
    const intento = await prisma.intentoDePago.findFirstOrThrow();
    return prisma.devolucionEnLinea.create({
      data: {
        intentoDePagoId: intento.id,
        motivo: 'CANCELACION',
        monto: '30.00',
        estado: 'FALLIDA',
        intentos: 10,
        ultimoIntentoEn: new Date(),
        resueltaEn: new Date(),
        mensaje: 'Culqi rechazó por falta de ventas en tránsito.',
      },
    });
  }

  async function crearComprobanteRechazado() {
    await pagar();
    sunat.respuesta = {
      tipo: 'RECHAZADO',
      codigo: '2324',
      descripcion: 'El RUC del emisor no está activo.',
      cdr: '<cdr-rechazo />',
    };
    await app.get(EmitirComprobantesUseCase).ejecutar();
    return prisma.comprobante.findFirstOrThrow();
  }

  it('solo administración puede consultar y reintentar incidencias, sin caché ni fugas', async () => {
    const recepcion = await sesionDeRecepcionista(app, admin);
    await api().get('/api/administracion/caja/incidencias').expect(401);
    await api()
      .get('/api/administracion/caja/incidencias')
      .set('Cookie', escenario.jugador)
      .expect(403);
    await api()
      .get('/api/administracion/caja/incidencias')
      .set('Cookie', recepcion)
      .expect(403);
    await api()
      .post('/api/administracion/caja/incidencias/devoluciones/1/reintento')
      .set('Cookie', recepcion)
      .expect(403);
    await api()
      .post('/api/administracion/caja/incidencias/comprobantes/1/reintento')
      .set('Cookie', escenario.jugador)
      .expect(403);

    const lista = await api()
      .get('/api/administracion/caja/incidencias')
      .set('Cookie', admin)
      .expect(200);
    expect(lista.headers['cache-control']).toBe('no-store');
    expect(lista.body).toEqual({
      devolucionesFallidas: [],
      comprobantesRechazados: [],
      total: 0,
    });
    await api()
      .post('/api/administracion/caja/incidencias/devoluciones/9999/reintento')
      .set('Cookie', admin)
      .expect(404);
    await api()
      .post('/api/administracion/caja/incidencias/comprobantes/abc/reintento')
      .set('Cookie', admin)
      .expect(404);
  });

  it('lista una devolución fallida, la reintenta en línea, la saca de pendientes y deja rastro en el historial', async () => {
    const fallida = await crearDevolucionFallida();

    const antes = await api()
      .get('/api/administracion/caja/incidencias')
      .set('Cookie', admin)
      .expect(200);
    expect(antes.body.total).toBe(1);
    expect(antes.body.devolucionesFallidas[0]).toMatchObject({
      id: fallida.id,
      reserva: reserva.codigo,
      monto: '30.00',
      intentos: 10,
      mensaje: 'Culqi rechazó por falta de ventas en tránsito.',
    });
    // No se filtran XML, CDR ni datos personales de contacto o documento.
    expect(JSON.stringify(antes.body)).not.toContain('@');

    const reintento = await api()
      .post(
        `/api/administracion/caja/incidencias/devoluciones/${fallida.id}/reintento`,
      )
      .set('Cookie', admin)
      .expect(201);
    expect(reintento.body).toEqual({
      id: fallida.id,
      estado: 'DEVUELTA',
      mensaje: null,
    });

    const despues = await api()
      .get('/api/administracion/caja/incidencias')
      .set('Cookie', admin)
      .expect(200);
    expect(despues.body.total).toBe(0);

    // Ya devuelta, un segundo reintento devuelve 409 y la base bloquea borrar el reintento.
    await api()
      .post(
        `/api/administracion/caja/incidencias/devoluciones/${fallida.id}/reintento`,
      )
      .set('Cookie', admin)
      .expect(409);

    const historial = await api()
      .get('/api/historial')
      .query({ categoria: 'CAJA' })
      .set('Cookie', admin)
      .expect(200);
    const acciones = (
      historial.body.registros as { accion: string; importante: boolean }[]
    ).map((r) => ({ accion: r.accion, importante: r.importante }));
    expect(acciones).toContainEqual({
      accion: 'REINTENTO_DE_DEVOLUCION',
      importante: true,
    });
    expect(acciones).toContainEqual({
      accion: 'DEVOLUCION_EN_LINEA',
      importante: true,
    });
  });

  it('dos reintentos simultáneos sobre la misma devolución fallida ejecutan uno solo', async () => {
    const fallida = await crearDevolucionFallida();
    const espia = jest.spyOn(pasarela, 'devolver');

    const respuestas = await Promise.all([
      api()
        .post(
          `/api/administracion/caja/incidencias/devoluciones/${fallida.id}/reintento`,
        )
        .set('Cookie', admin),
      api()
        .post(
          `/api/administracion/caja/incidencias/devoluciones/${fallida.id}/reintento`,
        )
        .set('Cookie', admin),
    ]);

    expect(respuestas.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      201, 409,
    ]);
    expect(espia).toHaveBeenCalledTimes(1);
    espia.mockRestore();
  });

  it('lista un comprobante rechazado por SUNAT, lo reenvía y registra el reintento en el historial', async () => {
    const rechazado = await crearComprobanteRechazado();

    const antes = await api()
      .get('/api/administracion/caja/incidencias')
      .set('Cookie', admin)
      .expect(200);
    expect(antes.body.total).toBe(1);
    expect(antes.body.comprobantesRechazados[0]).toMatchObject({
      id: rechazado.id,
      tipo: 'BOLETA',
      numero: 'B001-00000001',
      reserva: reserva.codigo,
      estado: 'RECHAZADO',
      codigoDeRespuesta: '2324',
      mensajeDeRespuesta: 'El RUC del emisor no está activo.',
    });

    sunat.respuesta = {
      tipo: 'ACEPTADO',
      codigo: '0',
      descripcion: 'Aceptado',
      observaciones: [],
      cdr: '<cdr-ok />',
    };
    const reintento = await api()
      .post(
        `/api/administracion/caja/incidencias/comprobantes/${rechazado.id}/reintento`,
      )
      .set('Cookie', admin)
      .expect(201);
    expect(reintento.body).toEqual({
      id: rechazado.id,
      estado: 'ACEPTADO',
      codigo: '0',
      mensaje: 'Aceptado',
    });

    const despues = await api()
      .get('/api/administracion/caja/incidencias')
      .set('Cookie', admin)
      .expect(200);
    expect(despues.body.total).toBe(0);

    await api()
      .post(
        `/api/administracion/caja/incidencias/comprobantes/${rechazado.id}/reintento`,
      )
      .set('Cookie', admin)
      .expect(409);

    const historial = await api()
      .get('/api/historial')
      .query({ categoria: 'CAJA', accion: 'REINTENTO_DE_COMPROBANTE' })
      .set('Cookie', admin)
      .expect(200);
    expect(historial.body.registros).toHaveLength(1);
    expect(historial.body.registros[0]).toMatchObject({
      accion: 'REINTENTO_DE_COMPROBANTE',
      sujeto: 'B001-00000001',
      importante: true,
    });
  });
});
