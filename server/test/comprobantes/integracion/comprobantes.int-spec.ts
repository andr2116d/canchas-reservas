import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { EmitirComprobantesUseCase } from '../../../src/modulos/comprobantes/aplicacion/emitir-comprobantes.use-case';
import { SUNAT } from '../../../src/modulos/comprobantes/aplicacion/sunat.port';
import { DevolverPagosDeVencidasUseCase } from '../../../src/modulos/pagos/aplicacion/devolver-pagos-de-vencidas.use-case';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { unosDatosDelLocal } from '../../datos-del-local/fabricas/datos-del-local-validos';
import { unaParte } from '../../pagos/fabricas/parte-del-pago';
import { unJugadorMas } from '../../reservas/fabricas/local-listo';
import { escenarioDeCancelacion } from '../../reservas/fabricas/reserva-para-cancelar';
import { SunatDePrueba } from '../dobles/comprobantes-en-memoria';

describe('Comprobantes electrónicos de los pagos en línea', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let sunat: SunatDePrueba;
  let escenario: Awaited<ReturnType<typeof escenarioDeCancelacion>>;
  let reserva: { id: number; codigo: string };

  beforeEach(async () => {
    sunat = new SunatDePrueba();
    ({ app, prisma } = await crearAppDePrueba((c) =>
      c.overrideProvider(SUNAT).useValue(sunat),
    ));
    await limpiarTablas(prisma);
    escenario = await escenarioDeCancelacion(app, prisma);
    const { administrador } = escenario.local;
    await request(app.getHttpServer())
      .put('/api/datos-del-local')
      .set('Cookie', administrador)
      .send({ ...unosDatosDelLocal(), versionLeida: null })
      .expect(200);
    reserva = await escenario.reservaEn(72, 'PENDIENTE_DE_PAGO');
  });
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());
  const ruta = (final = '') =>
    `/api/reservas/${reserva.codigo}/comprobantes${final}`;
  const pagar = (cambios: Record<string, unknown> = {}) =>
    api()
      .post(`/api/reservas/${reserva.codigo}/pago`)
      .set('Cookie', escenario.jugador)
      .send(unaParte(cambios))
      .expect(200);
  const emitir = () => app.get(EmitirComprobantesUseCase).ejecutar();

  it('cada cobro aprobado tiene su boleta, firmada, cifrada y aceptada por SUNAT, una sola vez', async () => {
    await pagar();

    expect(await Promise.all([emitir(), emitir()])).toBeDefined();
    await emitir();

    const comprobantes = await prisma.comprobante.findMany();
    expect(comprobantes).toHaveLength(1);
    expect(comprobantes[0]).toMatchObject({
      tipo: 'BOLETA',
      serie: 'B001',
      numero: 1,
      estado: 'ACEPTADO',
      codigoDeRespuesta: '0',
    });
    expect(String(comprobantes[0].total)).toBe('30');
    expect(String(comprobantes[0].igv)).toBe('4.58');
    for (const cifrado of [
      comprobantes[0].adquirenteNumeroCifrado,
      comprobantes[0].adquirenteNombreCifrado,
      comprobantes[0].xmlCifrado,
    ])
      expect(cifrado).toMatch(/^v2:/);
    expect(sunat.enviados).toEqual(['20131312955-03-B001-1']);
  });

  it('el titular ve sus comprobantes y los descarga en PDF y en XML; nadie más', async () => {
    await pagar();
    await emitir();

    const { body } = await api()
      .get(ruta())
      .set('Cookie', escenario.jugador)
      .expect(200);
    expect(body).toEqual([
      expect.objectContaining({
        tipo: 'BOLETA',
        serie: 'B001',
        numero: 1,
        total: '30.00',
        estado: 'ACEPTADO',
      }),
    ]);
    const pdf = await api()
      .get(ruta(`/${body[0].id}/pdf`))
      .set('Cookie', escenario.jugador)
      .buffer(true)
      .expect(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect(pdf.headers['content-disposition']).toBe(
      'attachment; filename="20131312955-03-B001-1.pdf"',
    );
    expect(
      Buffer.from(pdf.body as Buffer)
        .subarray(0, 5)
        .toString(),
    ).toBe('%PDF-');
    const xml = await api()
      .get(ruta(`/${body[0].id}/xml`))
      .set('Cookie', escenario.jugador)
      .buffer(true)
      .expect(200);
    expect(xml.headers['content-type']).toMatch(/^application\/xml/);

    const otro = await unJugadorMas(app, 2);
    await api().get(ruta()).set('Cookie', otro).expect(404);
    await api()
      .get(ruta(`/${body[0].id}/pdf`))
      .set('Cookie', otro)
      .expect(404);
    await api()
      .get(ruta('/99999999999/pdf'))
      .set('Cookie', escenario.jugador)
      .expect(404);
    await api().get(ruta()).expect(401);
  });

  it('una devolución en línea lleva su nota de crédito, que anula la boleta que devuelve entera', async () => {
    await pagar();
    await emitir();
    await api()
      .post(`/api/reservas/${reserva.codigo}/cancelacion`)
      .set('Cookie', escenario.jugador)
      .send({ forma: 'A_SUS_MEDIOS', totalADevolver: '30.00' })
      .expect(200);
    await app.get(DevolverPagosDeVencidasUseCase).ejecutar();

    await emitir();

    const nota = await prisma.comprobante.findFirstOrThrow({
      where: { tipo: 'NOTA_DE_CREDITO' },
    });
    expect(nota).toMatchObject({
      serie: 'BC01',
      numero: 1,
      motivoDeLaNota: '01',
      estado: 'ACEPTADO',
    });
    expect(sunat.firmados.at(-1)?.nota).toMatchObject({
      modifica: { tipo: 'BOLETA', serie: 'B001', numero: 1 },
      motivo: '01',
    });
  });

  it('el cobro y la devolución emiten una boleta y una nota sin datos del titular', async () => {
    await pagar({ boletaSinDocumento: true });
    await Promise.all([emitir(), emitir()]);
    const original = await prisma.comprobante.findFirstOrThrow({
      where: { tipo: 'BOLETA' },
    });
    expect(original).toMatchObject({
      adquirenteTipoDeDocumento: null,
      adquirenteNumeroCifrado: null,
      adquirenteNombreCifrado: null,
    });
    expect(sunat.firmados[0].adquirente).toBeNull();
    await api()
      .get(ruta(`/${original.id}/pdf`))
      .set('Cookie', escenario.jugador)
      .expect(200);
    const xml = await api()
      .get(ruta(`/${original.id}/xml`))
      .set('Cookie', escenario.jugador)
      .expect(200);
    expect(xml.headers['content-type']).toMatch(/^application\/xml/);
    expect(xml.text).toBe(
      `<firmado>${original.serie}-${original.numero}</firmado>`,
    );
    const otro = await unJugadorMas(app, 2);
    await api()
      .get(ruta(`/${original.id}/xml`))
      .set('Cookie', otro)
      .expect(404);

    await api()
      .post(`/api/reservas/${reserva.codigo}/cancelacion`)
      .set('Cookie', escenario.jugador)
      .send({ forma: 'A_SUS_MEDIOS', totalADevolver: '30.00' })
      .expect(200);
    await app.get(DevolverPagosDeVencidasUseCase).ejecutar();
    await emitir();

    expect(
      await prisma.comprobante.findFirstOrThrow({
        where: { tipo: 'NOTA_DE_CREDITO' },
      }),
    ).toMatchObject({
      referenciaId: original.id,
      adquirenteTipoDeDocumento: null,
      adquirenteNumeroCifrado: null,
    });
    expect(sunat.firmados.at(-1)?.adquirente).toBeNull();
  });

  it('rechaza una opción inválida y dos tipos de comprobante antes de iniciar el cobro', async () => {
    const respuesta = (cambios: Record<string, unknown>) =>
      api()
        .post(`/api/reservas/${reserva.codigo}/pago`)
        .set('Cookie', escenario.jugador)
        .send(unaParte(cambios))
        .expect(400);
    await respuesta({ boletaSinDocumento: 'true' });
    await respuesta({ boletaSinDocumento: null });
    await respuesta({
      boletaSinDocumento: true,
      factura: { ruc: '20131312955', razonSocial: 'Empresa de prueba' },
    });

    expect(await prisma.intentoDePago.count()).toBe(0);
    expect(await prisma.comprobante.count()).toBe(0);
  });

  it('con factura pedida emite una factura a la empresa, con su RUC guardado cifrado', async () => {
    await pagar({
      factura: {
        ruc: '20131312955',
        razonSocial: 'Deportes del Norte S.A.C.',
        direccion: 'Av. España 123, Trujillo',
      },
    });

    await emitir();

    const intento = await prisma.intentoDePago.findFirstOrThrow();
    expect(intento.facturaRucCifrado).toMatch(/^v2:/);
    expect(await prisma.comprobante.findFirstOrThrow()).toMatchObject({
      tipo: 'FACTURA',
      serie: 'F001',
      adquirenteTipoDeDocumento: '6',
    });
    expect(sunat.firmados[0].adquirente).toEqual({
      tipoDeDocumento: '6',
      numero: '20131312955',
      nombre: 'DEPORTES DEL NORTE S.A.C.',
      direccion: 'Av. España 123, Trujillo',
    });
  });

  it('una factura con un RUC inválido no cobra y dice qué falta', async () => {
    const { body } = await api()
      .post(`/api/reservas/${reserva.codigo}/pago`)
      .set('Cookie', escenario.jugador)
      .send(
        unaParte({
          factura: {
            ruc: '20131312956',
            razonSocial: 'Deportes del Norte S.A.C.',
          },
        }),
      )
      .expect(400);

    expect(body.errores).toEqual({
      facturaRuc: 'El RUC no es válido: revisa sus dígitos.',
    });
    expect(await prisma.intentoDePago.count()).toBe(0);
  });

  it('la base no deja cambiar un comprobante aceptado ni borrarlo', async () => {
    await pagar();
    await emitir();
    const comprobante = await prisma.comprobante.findFirstOrThrow();

    await expect(
      prisma.comprobante.update({
        where: { id: comprobante.id },
        data: { descripcion: 'otra' },
      }),
    ).rejects.toThrow(/no se edita/);
    await expect(
      prisma.comprobante.delete({ where: { id: comprobante.id } }),
    ).rejects.toThrow(/no se edita/);
  });
});
