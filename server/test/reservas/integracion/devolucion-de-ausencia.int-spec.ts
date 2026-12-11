import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeRecepcionista } from '../../compartido/soporte/sesiones-de-prueba';
import { guardarReserva } from '../fabricas/reserva-de-prueba';
import { escenarioDeCancelacion } from '../fabricas/reserva-para-cancelar';

describe('Ausencia con devolución del excedente', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let escenario: Awaited<ReturnType<typeof escenarioDeCancelacion>>;
  let recepcion: string;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    escenario = await escenarioDeCancelacion(app, prisma);
    recepcion = await sesionDeRecepcionista(app, escenario.local.administrador);
  });
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());

  /** Reserva confirmada cuyo turno empezó hace 30 minutos (ya pasó la tolerancia de 15 min). */
  const reservaSinLlegar = () =>
    guardarReserva(prisma, {
      canchaId: escenario.local.canchas[0].id,
      inicio: new Date(Date.now() - 30 * 60_000).toISOString(),
      estado: 'CONFIRMADA',
      titularId: escenario.titularId,
    });

  it('si pagó el total con tarjeta, devuelve el excedente en línea y bloquea la corrección', async () => {
    const reserva = await reservaSinLlegar();
    const intento = await prisma.intentoDePago.create({
      data: {
        reservaId: reserva.id,
        objetivo: 'TOTAL',
        medio: 'TARJETA',
        monto: '60.00',
        estado: 'APROBADO',
        codigoDeCargo: 'chr_aus_tarjeta_1',
        resueltoEn: new Date(),
      },
    });
    await prisma.pago.create({
      data: {
        reservaId: reserva.id,
        concepto: 'ADELANTO',
        metodo: 'TARJETA',
        monto: '60.00',
        intentoDePagoId: intento.id,
        registradoPorId: escenario.titularId,
        registradoEn: new Date(),
      },
    });

    const detalle = await api()
      .get(`/api/reservas/${reserva.codigo}/ausencia`)
      .set('Cookie', recepcion)
      .expect(200);
    expect(detalle.body).toMatchObject({
      tipo: 'por-marcar',
      adelanto: '30.00',
      pagado: '60.00',
      retenido: '30.00',
      porDevolver: '30.00',
      lineas: [{ medio: 'TARJETA', monto: '30.00', vuelveSolo: true }],
    });

    await api()
      .post(`/api/reservas/${reserva.codigo}/ausencia`)
      .set('Cookie', recepcion)
      .expect(200);

    const devolucionesEnLinea = await prisma.devolucionEnLinea.findMany();
    expect(devolucionesEnLinea).toHaveLength(1);
    expect(devolucionesEnLinea[0]).toMatchObject({
      intentoDePagoId: intento.id,
      motivo: 'AUSENCIA',
      estado: 'PENDIENTE',
    });
    expect(devolucionesEnLinea[0].monto.toFixed(2)).toBe('30.00');

    const { body: pendientes } = await api()
      .get('/api/compensaciones')
      .set('Cookie', recepcion)
      .expect(200);
    expect(pendientes.porDevolver).toEqual([]);

    const correccion = await api()
      .post(`/api/reservas/${reserva.codigo}/ausencia/correccion`)
      .set('Cookie', escenario.local.administrador)
      .send({ motivo: 'Se marcó por error en otra cancha.' })
      .expect(409);
    expect(correccion.body.mensaje).toBe(
      'Ya se inició una devolución por esta ausencia; no se puede corregir.',
    );
  });

  it('si pagó en efectivo, aparece en Por devolver, evita doble entrega simultánea y entra a caja e historial', async () => {
    const reserva = await reservaSinLlegar();
    await escenario.pagar(reserva.id, '30.00', 'ADELANTO');
    await escenario.pagar(reserva.id, '30.00', 'SALDO');

    await api()
      .post(`/api/reservas/${reserva.codigo}/ausencia`)
      .set('Cookie', recepcion)
      .expect(200);

    const { body: lista } = await api()
      .get('/api/compensaciones')
      .set('Cookie', recepcion)
      .expect(200);
    expect(lista.porDevolver).toHaveLength(1);
    const { ausenciaId } = lista.porDevolver[0] as { ausenciaId: number };
    expect(lista.porDevolver[0]).toMatchObject({
      codigo: reserva.codigo,
      importe: '30.00',
      pendiente: '30.00',
    });

    // Seguridad: sin sesión, rol jugador e id fuera de rango.
    await api()
      .post(`/api/compensaciones/ausencias/${ausenciaId}/devoluciones`)
      .send({ monto: '30', metodo: 'EFECTIVO' })
      .expect(401);
    await api()
      .post(`/api/compensaciones/ausencias/${ausenciaId}/devoluciones`)
      .set('Cookie', escenario.jugador)
      .send({ monto: '30', metodo: 'EFECTIVO' })
      .expect(403);
    await api()
      .post('/api/compensaciones/ausencias/999999999999/devoluciones')
      .set('Cookie', recepcion)
      .send({ monto: '30', metodo: 'EFECTIVO' })
      .expect(404);

    // Concurrencia: dos entregas simultáneas dejan una sola.
    const [a, b] = await Promise.all([
      api()
        .post(`/api/compensaciones/ausencias/${ausenciaId}/devoluciones`)
        .set('Cookie', recepcion)
        .send({ monto: '30', metodo: 'EFECTIVO' }),
      api()
        .post(`/api/compensaciones/ausencias/${ausenciaId}/devoluciones`)
        .set('Cookie', recepcion)
        .send({ monto: '30', metodo: 'EFECTIVO' }),
    ]);
    expect([a.status, b.status].sort((x, y) => x - y)).toEqual([200, 409]);
    expect(await prisma.devolucionDeAusencia.count()).toBe(1);

    const { body: caja } = await api()
      .get('/api/recepcion/caja')
      .set('Cookie', recepcion)
      .expect(200);
    expect(caja.efectivoEsperado).toBe(-3000);

    const { body: historial } = await api()
      .get('/api/historial?categoria=RESERVAS')
      .set('Cookie', escenario.local.administrador)
      .expect(200);
    expect(
      (historial.registros as { accion: string; sujeto: string }[]).some(
        (r) =>
          r.accion === 'DEVOLUCION_ENTREGADA' &&
          r.sujeto === `Reserva ${reserva.codigo}`,
      ),
    ).toBe(true);

    // Tras entregar dinero, ya no se corrige la ausencia.
    await api()
      .post(`/api/reservas/${reserva.codigo}/ausencia/correccion`)
      .set('Cookie', escenario.local.administrador)
      .send({ motivo: 'Se marcó por error en otra cancha.' })
      .expect(409);
  });

  it('si aún no se entregó nada en recepción, corregir la ausencia la quita de Por devolver', async () => {
    const reserva = await reservaSinLlegar();
    await escenario.pagar(reserva.id, '80.00', 'ADELANTO');

    await api()
      .post(`/api/reservas/${reserva.codigo}/ausencia`)
      .set('Cookie', recepcion)
      .expect(200);
    const { body: antes } = await api()
      .get('/api/compensaciones')
      .set('Cookie', recepcion)
      .expect(200);
    const { ausenciaId } = antes.porDevolver[0] as { ausenciaId: number };

    await api()
      .post(`/api/reservas/${reserva.codigo}/ausencia/correccion`)
      .set('Cookie', escenario.local.administrador)
      .send({ motivo: 'El titular llegó con permiso de administración.' })
      .expect(200);

    const { body: despues } = await api()
      .get('/api/compensaciones')
      .set('Cookie', recepcion)
      .expect(200);
    expect(despues.porDevolver).toEqual([]);
    await api()
      .post(`/api/compensaciones/ausencias/${ausenciaId}/devoluciones`)
      .set('Cookie', recepcion)
      .send({ monto: '40', metodo: 'EFECTIVO' })
      .expect(404);
  });

  it('si el excedente se pagó con crédito, vuelve automáticamente al crédito disponible', async () => {
    const reserva = await reservaSinLlegar();
    await prisma.pago.createMany({
      data: [
        {
          reservaId: reserva.id,
          concepto: 'ADELANTO',
          metodo: 'EFECTIVO',
          monto: '30.00',
          registradoPorId: escenario.titularId,
          registradoEn: new Date(Date.now() - 60_000),
        },
        {
          reservaId: reserva.id,
          concepto: 'SALDO',
          metodo: 'CREDITO',
          monto: '30.00',
          registradoPorId: escenario.titularId,
          registradoEn: new Date(),
        },
      ],
    });

    await api()
      .post(`/api/reservas/${reserva.codigo}/ausencia`)
      .set('Cookie', recepcion)
      .expect(200);

    const ausencia = await prisma.ausenciaDeReserva.findFirstOrThrow();
    expect(ausencia.devolucionAlCredito.toFixed(2)).toBe('30.00');
    const { body: credito } = await api()
      .get('/api/mi-credito')
      .set('Cookie', escenario.jugador)
      .expect(200);
    // El pago con crédito descontó 30 y la ausencia devolvió 30 al crédito: neto 0.00.
    expect(credito.disponible).toBe('0.00');
  });
});
