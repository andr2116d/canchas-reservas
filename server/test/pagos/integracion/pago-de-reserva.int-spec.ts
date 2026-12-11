import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import {
  TOKEN_APROBADO,
  TOKEN_RECHAZADO,
} from '../../../src/modulos/pagos/infraestructura/pasarela/demostracion-pasarela-de-pagos.adapter';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { escenarioDeCancelacion } from '../../reservas/fabricas/reserva-para-cancelar';
import { darCredito, unaParte } from '../fabricas/parte-del-pago';

describe('Pagar una reserva en línea', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let escenario: Awaited<ReturnType<typeof escenarioDeCancelacion>>;
  let reserva: { id: number; codigo: string };

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    escenario = await escenarioDeCancelacion(app, prisma);
    reserva = await escenario.reservaEn(72, 'PENDIENTE_DE_PAGO');
  });
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());
  const pagar = (cuerpo: object, codigo = reserva.codigo) =>
    api()
      .post(`/api/reservas/${codigo}/pago`)
      .set('Cookie', escenario.jugador)
      .send(cuerpo);
  const guardada = () =>
    prisma.reserva.findUniqueOrThrow({
      where: { id: reserva.id },
      include: { pagos: true, intentosDePago: true },
    });

  it('antes de pagar muestra lo que falta, la regla de la reserva y el modo de demostración', async () => {
    const { body } = await api()
      .get(`/api/reservas/${reserva.codigo}/pago`)
      .set('Cookie', escenario.jugador)
      .expect(200);

    expect(body).toMatchObject({
      codigo: reserva.codigo,
      estado: 'PENDIENTE_DE_PAGO',
      precio: '60.00',
      adelanto: '30.00',
      falta: { ADELANTO: '30.00', TOTAL: '60.00' },
      maximoDeCobros: 3,
      modo: 'DEMOSTRACION',
      credenciales: null,
      condiciones: { version: '2026-12-11-2', aceptarTerminos: false },
    });
    expect(body.correo).toMatch(/^jugador\.\d+@gmail\.com$/);
    expect(body.condiciones.regla).toEqual([
      { desdeHoras: 24, porcentaje: 100, ofreceCredito: true },
      { desdeHoras: 0, porcentaje: 0, ofreceCredito: false },
    ]);
  });

  it('una cuenta que aceptó documentos anteriores los acepta de nuevo al pagar', async () => {
    await prisma.usuario.update({
      where: { id: escenario.titularId },
      data: { versionLegalAceptada: '2026-11-24' },
    });
    const { body } = await api()
      .get(`/api/reservas/${reserva.codigo}/pago`)
      .set('Cookie', escenario.jugador)
      .expect(200);
    expect(body.condiciones).toMatchObject({
      version: '2026-12-11-2',
      aceptarTerminos: true,
    });

    await pagar(unaParte()).expect(200);

    expect(
      await prisma.usuario.findUniqueOrThrow({
        where: { id: escenario.titularId },
        select: { versionLegalAceptada: true, canalAceptacionLegal: true },
      }),
    ).toEqual({
      versionLegalAceptada: '2026-12-11-2',
      canalAceptacionLegal: 'web',
    });
  });

  it('un pago aprobado del adelanto confirma la reserva, guarda el pago y avisa', async () => {
    const { body } = await pagar(unaParte({ token: TOKEN_APROBADO })).expect(
      200,
    );

    expect(body).toEqual({
      codigo: reserva.codigo,
      estado: 'CONFIRMADA',
      aprobado: true,
      mensaje: null,
      pideAutenticacion: false,
    });
    const fila = await guardada();
    expect(fila).toMatchObject({
      estado: 'CONFIRMADA',
      venceEn: null,
      versionDeCondiciones: '2026-12-11-2',
    });
    expect(fila.intentosDePago).toEqual([
      expect.objectContaining({
        estado: 'APROBADO',
        medio: 'TARJETA',
        codigoDeCargo: expect.stringMatching(/^demo_/),
      }),
    ]);
    expect(fila.pagos).toEqual([
      expect.objectContaining({
        concepto: 'ADELANTO',
        metodo: 'TARJETA',
        registradoPorId: escenario.titularId,
        intentoDePagoId: fila.intentosDePago[0].id,
      }),
    ]);
    const avisos = await prisma.aviso.findMany({
      where: { tipo: 'RESERVA_PAGADA', referencia: reserva.codigo },
    });
    expect(avisos.map(({ destinatarioId }) => destinatarioId)).toContain(
      escenario.titularId,
    );
  });

  it('se paga por partes con Yape y tarjeta hasta completar el total', async () => {
    await pagar(
      unaParte({ objetivo: 'TOTAL', medio: 'YAPE', monto: '10' }),
    ).expect(200);
    await pagar(unaParte({ objetivo: 'TOTAL', monto: '25' })).expect(200);
    const { body } = await pagar(
      unaParte({ objetivo: 'TOTAL', monto: '25' }),
    ).expect(200);

    expect(body.estado).toBe('CONFIRMADA');
    const fila = await guardada();
    expect(
      fila.pagos.map(({ concepto, metodo, monto }) => [
        concepto,
        metodo,
        String(monto),
      ]),
    ).toEqual([
      ['ADELANTO', 'YAPE', '10'],
      ['ADELANTO', 'TARJETA', '20'],
      ['SALDO', 'TARJETA', '5'],
      ['SALDO', 'TARJETA', '25'],
    ]);
  });

  it('un pago rechazado devuelve el motivo y la reserva sigue esperando el pago', async () => {
    const { body } = await pagar(unaParte({ token: TOKEN_RECHAZADO })).expect(
      200,
    );

    expect(body).toMatchObject({
      estado: 'PENDIENTE_DE_PAGO',
      aprobado: false,
    });
    expect(body.mensaje).toContain('rechazado');
    const fila = await guardada();
    expect(fila.pagos).toEqual([]);
    expect(fila.intentosDePago[0]).toMatchObject({
      estado: 'RECHAZADO',
      codigoDeCargo: null,
    });
  });

  it('usa primero el crédito y, si alcanza, confirma sin cobrar', async () => {
    await darCredito(
      prisma,
      {
        canchaId: escenario.local.canchas[0].id,
        titularId: escenario.titularId,
      },
      '40.00',
    );

    const { body } = await pagar(unaParte({ token: '' })).expect(200);

    expect(body.estado).toBe('CONFIRMADA');
    const fila = await guardada();
    expect(fila.intentosDePago).toEqual([]);
    expect(
      fila.pagos.map(({ metodo, monto }) => [metodo, String(monto)]),
    ).toEqual([['CREDITO', '30']]);
    const { body: credito } = await api()
      .get('/api/mi-credito')
      .set('Cookie', escenario.jugador)
      .expect(200);
    expect(credito).toMatchObject({ disponible: '10.00' });
  });

  it('no cobra una reserva vencida', async () => {
    await prisma.reserva.update({
      where: { id: reserva.id },
      data: { venceEn: new Date(Date.now() - 1000) },
    });

    const { body } = await pagar(unaParte()).expect(409);

    expect(body.mensaje).toBe('La reserva venció. Crea una nueva.');
    expect((await guardada()).intentosDePago).toEqual([]);
  });

  it('exige aceptar la regla de cancelación y no guarda nada sin ella', async () => {
    const { body } = await pagar(unaParte({ aceptaCondiciones: false })).expect(
      400,
    );

    expect(body.errores).toEqual({
      aceptaCondiciones: 'Acepta la regla de cancelación de esta reserva.',
    });
    expect((await guardada()).versionDeCondiciones).toBeNull();
  });

  it('acepta otro correo solo para el pago y rechaza uno inválido en su campo, sin abrir el cobro', async () => {
    const invalido = await pagar(unaParte({ correo: 'no-es-correo' })).expect(
      400,
    );

    expect(invalido.body.errores.correo).toBe(
      'El correo no tiene un formato válido.',
    );
    expect((await guardada()).intentosDePago).toEqual([]);
    await pagar(unaParte({ correo: 'otro@correo.pe' })).expect(200);
    expect((await guardada()).estado).toBe('CONFIRMADA');
  });
});
