import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { EmitirComprobantesUseCase } from '../../../src/modulos/comprobantes/aplicacion/emitir-comprobantes.use-case';
import { subirEvidenciaDePrueba } from '../../compartido/soporte/evidencia-de-prueba';
import { enLima } from '../../reservas/fabricas/local-de-reservas';
import { MANANA } from '../../reservas/fabricas/local-listo';
import type { SunatDePrueba } from '../dobles/comprobantes-en-memoria';
import { recepcionConComprobantes } from '../fabricas/recepcion-con-comprobantes';

describe('Comprobantes electrónicos de cobros y devoluciones en recepción', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let sunat: SunatDePrueba;
  let admin: string;
  let recepcion: string;
  let jugador: string;
  let titularId: number;
  let canchaId: number;
  let fecha: string;
  let ahora: Date;

  beforeEach(async () => {
    fecha = MANANA();
    ahora = enLima(fecha, '18:35');
    ({ app, prisma, sunat, admin, recepcion, jugador, titularId, canchaId } =
      await recepcionConComprobantes(() => ahora));
  });

  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());
  const emitir = () => app.get(EmitirComprobantesUseCase).ejecutar();

  it('emite factura inmediata en reserva presencial, se imprime en recepción y la descarga el jugador en su web', async () => {
    const ev = await subirEvidenciaDePrueba(app, recepcion);
    const creada = await api()
      .post('/api/recepcion/reservas')
      .set('Cookie', recepcion)
      .send({
        titularId,
        canchaId,
        fecha,
        desde: '19:00',
        precio: '80.00',
        adelanto: '40.00',
        cobro: {
          monto: '40.00',
          metodo: 'YAPE',
          numeroOperacion: '80010020',
          evidenciaId: ev.id,
          factura: {
            ruc: '20100066603',
            razonSocial: 'Club Trujillo S.A.C.',
            direccion: 'Av. Larco 450, Trujillo',
          },
        },
      })
      .expect(201);
    const codigo = String(creada.body.codigo);

    const enRecepcion = await api()
      .get(`/api/recepcion/reservas/${codigo}/comprobantes`)
      .set('Cookie', recepcion)
      .expect(200);
    expect(enRecepcion.body).toEqual([
      expect.objectContaining({
        tipo: 'FACTURA',
        serie: 'F001',
        numero: 1,
        total: '40.00',
        estado: 'POR_ENVIAR',
      }),
    ]);

    const comprobanteId = Number(enRecepcion.body[0].id);
    const pdfImprimir = await api()
      .get(
        `/api/recepcion/reservas/${codigo}/comprobantes/${comprobanteId}/pdf?imprimir=1`,
      )
      .set('Cookie', recepcion)
      .buffer(true)
      .expect(200);
    expect(pdfImprimir.headers['content-type']).toBe('application/pdf');
    expect(pdfImprimir.headers['content-disposition']).toMatch(
      /^inline; filename="20131312955-01-F001-1\.pdf"$/,
    );
    expect(pdfImprimir.headers['cache-control']).toBe('no-store');
    expect(pdfImprimir.headers['x-content-type-options']).toBe('nosniff');
    expect(
      Buffer.from(pdfImprimir.body as Buffer)
        .subarray(0, 5)
        .toString(),
    ).toBe('%PDF-');

    const enWeb = await api()
      .get(`/api/reservas/${codigo}/comprobantes`)
      .set('Cookie', jugador)
      .expect(200);
    expect(enWeb.body).toHaveLength(1);
    expect(enWeb.body[0].id).toBe(comprobanteId);

    await Promise.all([emitir(), emitir()]);
    expect(await prisma.comprobante.count()).toBe(1);
    const final = await prisma.comprobante.findFirstOrThrow();
    expect(final.estado).toBe('ACEPTADO');
    expect(sunat.enviados).toEqual(['20131312955-01-F001-1']);
  });

  it('cobra saldo en efectivo con redondeo (S/ 29.70), boleta sin documento y cobro de material', async () => {
    const ev = await subirEvidenciaDePrueba(app, recepcion);
    const creada = await api()
      .post('/api/recepcion/reservas')
      .set('Cookie', recepcion)
      .send({
        titularId,
        canchaId,
        fecha,
        desde: '19:00',
        precio: '80.00',
        adelanto: '40.00',
        cobro: {
          monto: '50.25',
          metodo: 'PLIN',
          numeroOperacion: 'PLIN5025',
          evidenciaId: ev.id,
        },
      })
      .expect(201);
    const codigo = String(creada.body.codigo);

    ahora = enLima(fecha, '18:45');
    await api()
      .post(`/api/recepcion/reservas/${codigo}/check-in`)
      .set('Cookie', recepcion)
      .send({ monto: '29.70', metodo: 'EFECTIVO', boletaSinDocumento: true })
      .expect(200);

    const adicional = await api()
      .post('/api/adicionales')
      .set('Cookie', admin)
      .send({ nombre: 'Conos de entrenamiento', precio: '15.00' })
      .expect(201);
    const adicionalId = Number(adicional.body.id);
    await api()
      .post(`/api/recepcion/reservas/${codigo}/material/entregas`)
      .set('Cookie', recepcion)
      .send({ adicionalId, cantidadEntregada: 1 })
      .expect(200);
    await api()
      .post(`/api/recepcion/reservas/${codigo}/material/devolucion`)
      .set('Cookie', recepcion)
      .send({
        decisionDelCargo: 'ACEPTADO',
        materiales: [{ adicionalId, devueltasEnBuenEstado: 0 }],
      })
      .expect(201);
    await api()
      .post(`/api/recepcion/reservas/${codigo}/material/cobro`)
      .set('Cookie', recepcion)
      .send({ monto: '15.00', metodo: 'EFECTIVO' })
      .expect(201);

    const filas = await prisma.comprobante.findMany({ orderBy: { id: 'asc' } });
    expect(filas).toHaveLength(3);
    expect(filas[0].total.toFixed(2)).toBe('50.25');
    expect(filas[1].total.toFixed(2)).toBe('29.70');
    expect(filas[1].adquirenteTipoDeDocumento).toBeNull();
    expect(filas[2].total.toFixed(2)).toBe('15.00');
    expect(filas[2].descripcion).toContain('Conos de entrenamiento (1)');
  });

  it('emite nota de crédito inmediata al entregar devolución presencial y bloquea accesos no autorizados', async () => {
    const creada = await api()
      .post('/api/recepcion/reservas')
      .set('Cookie', recepcion)
      .send({
        titularId,
        canchaId,
        fecha,
        desde: '19:00',
        precio: '80.00',
        adelanto: '40.00',
        cobro: { monto: '40.00', metodo: 'EFECTIVO' },
      })
      .expect(201);
    const codigo = String(creada.body.codigo);

    await api()
      .get(`/api/recepcion/reservas/${codigo}/comprobantes`)
      .expect(401);
    await api()
      .get(`/api/recepcion/reservas/${codigo}/comprobantes`)
      .set('Cookie', jugador)
      .expect(403);
    await api()
      .get(`/api/recepcion/reservas/${codigo}/comprobantes/abc/pdf`)
      .set('Cookie', recepcion)
      .expect(404);
    await api()
      .get(`/api/recepcion/reservas/${codigo}/comprobantes/999999999999/pdf`)
      .set('Cookie', recepcion)
      .expect(404);

    await api()
      .post(`/api/recepcion/reservas/${codigo}/cancelacion`)
      .set('Cookie', admin)
      .send({
        motivo: 'FALLA_DEL_LOCAL',
        descripcion: 'Lluvia intensa en la cancha.',
        forma: 'DINERO',
        totalADevolver: '40.00',
      })
      .expect(200);
    await api()
      .post(`/api/compensaciones/${codigo}/devoluciones`)
      .set('Cookie', recepcion)
      .send({ monto: '40.00', metodo: 'EFECTIVO' })
      .expect(200);

    const lista = await api()
      .get(`/api/recepcion/reservas/${codigo}/comprobantes`)
      .set('Cookie', admin)
      .expect(200);
    expect(lista.body).toEqual([
      expect.objectContaining({
        tipo: 'BOLETA',
        serie: 'B001',
        numero: 1,
        total: '40.00',
      }),
      expect.objectContaining({
        tipo: 'NOTA_DE_CREDITO',
        serie: 'BC01',
        numero: 1,
        total: '40.00',
      }),
    ]);
  });
  it('reparte una devolución entre sus comprobantes de turno sin modificar el cobro de material', async () => {
    const creada = await api()
      .post('/api/recepcion/reservas')
      .set('Cookie', recepcion)
      .send({
        titularId,
        canchaId,
        fecha,
        desde: '19:00',
        precio: '80.00',
        adelanto: '40.00',
        cobro: { monto: '40.00', metodo: 'EFECTIVO' },
      })
      .expect(201);
    const codigo = String(creada.body.codigo);
    const anticipo = await prisma.pago.findFirstOrThrow();
    for (const concepto of ['SALDO', 'MATERIAL'] as const) {
      const pago = await prisma.pago.create({
        data: {
          reservaId: anticipo.reservaId,
          registradoPorId: anticipo.registradoPorId,
          registradoEn: ahora,
          monto: '20.00',
          emitirComprobante: true,
          metodo: 'EFECTIVO',
          concepto,
        },
      });
      await app.get(EmitirComprobantesUseCase).emitirDePago(pago.id);
    }
    await api()
      .post(`/api/recepcion/reservas/${codigo}/cancelacion`)
      .set('Cookie', admin)
      .send({
        motivo: 'FALLA_DEL_LOCAL',
        descripcion: 'Lluvia intensa en la cancha.',
        forma: 'DINERO',
        totalADevolver: '60.00',
      })
      .expect(200);
    await api()
      .post(`/api/compensaciones/${codigo}/devoluciones`)
      .set('Cookie', recepcion)
      .send({ monto: '60.00', metodo: 'EFECTIVO' })
      .expect(200);
    const notas = await prisma.comprobante.findMany({
      where: { tipo: 'NOTA_DE_CREDITO' },
      include: { referencia: { include: { pago: true } } },
      orderBy: { total: 'asc' },
    });
    expect(
      notas.map(({ total, referencia }) => [
        total.toFixed(2),
        referencia?.pago?.concepto,
      ]),
    ).toEqual([
      ['20.00', 'SALDO'],
      ['40.00', 'ADELANTO'],
    ]);
  });
});
