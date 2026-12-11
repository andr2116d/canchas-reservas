import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { compensacionesListas } from '../fabricas/compensaciones-listas';

describe('Compensaciones', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let e: Awaited<ReturnType<typeof compensacionesListas>>;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    e = await compensacionesListas(app, prisma);
  });
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());
  const pendientes = async (cookie = e.recepcion) =>
    (await api().get('/api/compensaciones').set('Cookie', cookie).expect(200))
      .body.porDevolver as {
      codigo: string;
      estado: string;
      pendiente: string;
    }[];
  const devolver = (codigo: string, cuerpo: object, cookie = e.recepcion) =>
    api()
      .post(`/api/compensaciones/${codigo}/devoluciones`)
      .set('Cookie', cookie)
      .send(cuerpo);
  const acreditar = (codigo: string, cookie = e.recepcion) =>
    api().post(`/api/compensaciones/${codigo}/credito`).set('Cookie', cookie);

  it('lista lo pendiente, de la cancelación más antigua, con el cliente y el método con que pagó', async () => {
    const lista = await pendientes();

    expect(lista.map((c) => c.codigo)).toEqual([e.enDinero, e.enCredito]);
    expect(lista[0]).toMatchObject({
      forma: 'DINERO',
      importe: '30.00',
      pendiente: '30.00',
      estado: 'PENDIENTE',
      devolverHasta: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      diasHabilesRestantes: expect.any(Number),
      motivo: 'A_PEDIDO_DEL_CLIENTE',
      metodoDelPago: 'EFECTIVO',
    });
    expect(lista[0]).toHaveProperty('cliente.nombre');
    expect(lista[1]).toMatchObject({
      forma: 'CREDITO',
      motivo: 'FALLA_DEL_LOCAL',
    });
  });

  it('la devolución se entrega en partes, avisa al titular y sale de la lista al completarse', async () => {
    const parte = await devolver(e.enDinero, {
      monto: '10',
      metodo: 'EFECTIVO',
    }).expect(200);
    expect(parte.body).toMatchObject({
      entregado: '10.00',
      pendiente: '20.00',
      estado: 'PARCIAL',
    });
    const detalle = await api()
      .get(`/api/reservas/${e.enDinero}`)
      .set('Cookie', e.jugador)
      .expect(200);
    expect(detalle.body.cancelacion.compensacion).toEqual({
      forma: 'DINERO',
      importe: '30.00',
      entregado: '10.00',
      pendiente: '20.00',
      estado: 'PARCIAL',
    });

    await devolver(
      e.enDinero,
      { monto: '20.00', metodo: 'YAPE', numeroOperacion: 'op-778' },
      e.local.administrador,
    ).expect(200);

    expect((await pendientes()).map((c) => c.codigo)).toEqual([e.enCredito]);
    expect(
      await prisma.devolucionEntregada.count({
        where: { numeroOperacion: 'OP-778' },
      }),
    ).toBe(1);
    expect(
      await prisma.aviso.count({
        where: {
          tipo: 'DEVOLUCION_REGISTRADA',
          referencia: e.enDinero,
          destinatarioId: e.titularId,
        },
      }),
    ).toBe(2);
  });

  it('no deja devolver más de lo pendiente ni repetir un número de operación', async () => {
    const demas = await devolver(e.enDinero, {
      monto: '30.10',
      metodo: 'EFECTIVO',
    }).expect(400);
    await devolver(e.enDinero, {
      monto: '5',
      metodo: 'PLIN',
      numeroOperacion: '555',
    }).expect(200);
    const repetido = await devolver(e.enDinero, {
      monto: '5',
      metodo: 'PLIN',
      numeroOperacion: '555',
    }).expect(409);

    expect(demas.body.errores.monto).toBe(
      'El importe debe ser de S/ 0.01 a S/ 30.00.',
    );
    expect(repetido.body.errores.numeroOperacion).toBe(
      'El número de operación ya se usó en otra devolución.',
    );
  });

  it('lo pendiente con céntimos sueltos se entrega en efectivo a 10 céntimos hacia arriba y guarda el redondeo', async () => {
    const reserva = await e.reservaEn(80);
    await e.pagar(reserva.id, '30.00');
    await e.pagar(reserva.id, '7.75', 'SALDO');
    await api()
      .post(`/api/reservas/${reserva.codigo}/cancelacion`)
      .set('Cookie', e.jugador)
      .send({ forma: 'DINERO', totalADevolver: '37.75' })
      .expect(200);

    const exacto = await devolver(reserva.codigo, {
      monto: '37.75',
      metodo: 'EFECTIVO',
    }).expect(400);
    await devolver(reserva.codigo, {
      monto: '37.80',
      metodo: 'EFECTIVO',
    }).expect(200);

    expect(exacto.body.errores.monto).toBe(
      'En efectivo se devuelven S/ 37.80: no hay monedas de 1 ni de 5 céntimos.',
    );
    const entregada = await prisma.devolucionEntregada.findFirstOrThrow({
      where: { reservaId: reserva.id },
    });
    expect(entregada.monto.toFixed(2)).toBe('37.75');
    expect(entregada.redondeo.toFixed(2)).toBe('0.05');
    expect((await pendientes()).map(({ codigo }) => codigo)).not.toContain(
      reserva.codigo,
    );
  });

  it('habilita el crédito una vez, lo muestra al jugador y le avisa', async () => {
    await acreditar(e.enCredito).expect(200);
    await acreditar(e.enCredito).expect(409);

    const { body } = await api()
      .get('/api/mi-credito')
      .set('Cookie', e.jugador)
      .expect(200);
    expect(body).toEqual({ disponible: '30.00' });
    expect(
      await prisma.aviso.count({
        where: { tipo: 'CREDITO_HABILITADO', referencia: e.enCredito },
      }),
    ).toBe(1);
  });

  it('una devolución en dinero no se convierte en crédito ni al revés', async () => {
    await acreditar(e.enDinero).expect(409);
    await devolver(e.enCredito, { monto: '30', metodo: 'EFECTIVO' }).expect(
      409,
    );
  });

  it('la base no deja pasar lo pendiente, acreditar otro importe ni editar lo registrado', async () => {
    const reservaId = (
      await prisma.reserva.findUniqueOrThrow({ where: { codigo: e.enDinero } })
    ).id;
    const otra = (
      await prisma.reserva.findUniqueOrThrow({ where: { codigo: e.enCredito } })
    ).id;
    const entrega = {
      reservaId,
      metodo: 'EFECTIVO' as const,
      entregadaPorId: e.titularId,
      entregadaEn: new Date(),
    };

    await expect(
      prisma.devolucionEntregada.create({
        data: { ...entrega, monto: '30.01' },
      }),
    ).rejects.toThrow();
    const hecha = await prisma.devolucionEntregada.create({
      data: { ...entrega, monto: '1' },
    });
    await expect(
      prisma.devolucionEntregada.update({
        where: { id: hecha.id },
        data: { monto: '2' },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.creditoHabilitado.create({
        data: {
          reservaId: otra,
          titularId: e.titularId,
          monto: '29',
          habilitadoPorId: e.titularId,
          habilitadoEn: new Date(),
        },
      }),
    ).rejects.toThrow();
  });

  it('la devolución y el crédito entran al historial como importantes, con quién los registró', async () => {
    await devolver(e.enDinero, { monto: '30', metodo: 'EFECTIVO' }).expect(200);
    await acreditar(e.enCredito).expect(200);

    const { body } = await api()
      .get('/api/historial')
      .query({ categoria: 'RESERVAS', soloImportantes: 'true' })
      .set('Cookie', e.local.administrador)
      .expect(200);

    const acciones = (body.registros as { accion: string }[]).map(
      (r) => r.accion,
    );
    expect(acciones).toEqual(
      expect.arrayContaining([
        'DEVOLUCION_ENTREGADA',
        'CREDITO_HABILITADO',
        'CANCELACION',
      ]),
    );
  });
});
