import type { NestExpressApplication } from '@nestjs/platform-express';
import type { TestingModuleBuilder } from '@nestjs/testing';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { CUENTAS_DE_PAGO } from '../../../src/modulos/pagos/aplicacion/cuentas-de-pago.port';
import { PASARELA_DE_PAGOS } from '../../../src/modulos/pagos/aplicacion/pasarela-de-pagos.port';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { unJugadorMas } from '../../reservas/fabricas/local-listo';
import { escenarioDeCancelacion } from '../../reservas/fabricas/reserva-para-cancelar';
import { PasarelaDePrueba } from '../dobles/pasarela-de-prueba';
import { unaParte } from '../fabricas/parte-del-pago';

describe('Pagar una reserva en línea: seguridad', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let escenario: Awaited<ReturnType<typeof escenarioDeCancelacion>>;
  let reserva: { id: number; codigo: string };

  async function levantar(
    ajustar = (constructor: TestingModuleBuilder) => constructor,
  ) {
    ({ app, prisma } = await crearAppDePrueba(ajustar));
    await limpiarTablas(prisma);
    escenario = await escenarioDeCancelacion(app, prisma);
    reserva = await escenario.reservaEn(72, 'PENDIENTE_DE_PAGO');
  }
  afterEach(() => app.close());

  const ruta = (codigo = reserva.codigo) =>
    `/api/reservas/${encodeURIComponent(codigo)}/pago`;
  const pagar = (cuerpo: object, cookie = escenario.jugador, codigo?: string) =>
    request(app.getHttpServer())
      .post(ruta(codigo))
      .set('Cookie', cookie)
      .send(cuerpo);
  const sinTocar = async () => {
    const fila = await prisma.reserva.findUniqueOrThrow({
      where: { id: reserva.id },
      include: { intentosDePago: true, pagos: true },
    });
    expect(fila).toMatchObject({
      estado: 'PENDIENTE_DE_PAGO',
      intentosDePago: [],
      pagos: [],
    });
  };

  it('sin sesión responde 401 y el personal recibe 403', async () => {
    await levantar();

    await request(app.getHttpServer()).get(ruta()).expect(401);
    await request(app.getHttpServer())
      .post(ruta())
      .send(unaParte())
      .expect(401);
    await pagar(unaParte(), escenario.local.administrador).expect(403);
    await sinTocar();
  });

  it('la reserva de otra persona, o un código raro, responde como si no existiera', async () => {
    await levantar();
    const otro = await unJugadorMas(app, 2);

    await pagar(unaParte(), otro).expect(404);
    await request(app.getHttpServer())
      .get(ruta())
      .set('Cookie', otro)
      .expect(404);
    await pagar(unaParte(), escenario.jugador, "x'; DROP TABLE pago;--").expect(
      404,
    );
    await pagar(unaParte(), escenario.jugador, 'Z'.repeat(500)).expect(404);
    await sinTocar();
  });

  it('rechaza campos de más, medios que no son en línea y montos fuera de rango', async () => {
    await levantar();

    await pagar({ ...unaParte(), titularId: 99 }).expect(400);
    await pagar(unaParte({ medio: 'EFECTIVO' })).expect(400);
    await pagar(unaParte({ objetivo: 'TODO' })).expect(400);
    await pagar(unaParte({ aceptaCondiciones: 'si' })).expect(400);
    const { body } = await pagar(unaParte({ monto: '99999999999' })).expect(
      400,
    );
    expect(body.errores.monto).toBeDefined();
    await sinTocar();
  });

  it.each(['YAPE', 'TARJETA', 'BILLETERA'])(
    'con %s, un monto negativo, cero o mayor al saldo no llega a la pasarela',
    async (medio) => {
      const pasarela = new PasarelaDePrueba();
      await levantar((constructor) =>
        constructor.overrideProvider(PASARELA_DE_PAGOS).useValue(pasarela),
      );

      for (const monto of ['-0.25', '0.00', '30.01']) {
        const { body } = await pagar(unaParte({ medio, monto })).expect(400);
        expect(body.errores.monto).toBeDefined();
      }
      expect(pasarela.cobros).toEqual([]);
      expect(pasarela.ordenes).toEqual([]);
      await sinTocar();
    },
  );

  it('rechaza texto con caracteres de control o emojis partidos', async () => {
    await levantar();

    await pagar(unaParte({ token: 'tkn\u0000test' })).expect(400);
    await pagar(unaParte({ token: '\uD83D' })).expect(400);
    await sinTocar();
  });

  it('lo que responde no expone internos y de la cuenta solo da su correo a su titular', async () => {
    await levantar();

    const { body } = await request(app.getHttpServer())
      .get(ruta())
      .set('Cookie', escenario.jugador)
      .expect(200);
    const { correo, largoMaximoDelCorreo, ...resto } = body as {
      correo: string;
      largoMaximoDelCorreo: number | null;
    };

    // Los tokens de la pasarela piden un correo: el del titular, que es quien consulta.
    expect(correo).toMatch(/^jugador\.\d+@gmail\.com$/);
    expect(largoMaximoDelCorreo).toBeNull();
    expect(JSON.stringify(resto)).not.toMatch(
      /Cifrado|hash|titularId|correo|celular|"id"|sk_/i,
    );
  });

  it('frena a quien prueba muchos cobros seguidos desde la misma IP', async () => {
    await levantar();

    for (let vez = 0; vez < 10; vez += 1)
      await pagar(unaParte({ token: 'demostracion-rechazado' })).expect(200);
    await pagar(unaParte()).expect(429);
  });

  it('un error interno responde 500 sin detalles', async () => {
    await levantar((constructor) =>
      constructor.overrideProvider(CUENTAS_DE_PAGO).useValue({
        abrir: () => Promise.reject(new Error('detalle interno de la base')),
      }),
    );

    const { body } = await pagar(unaParte()).expect(500);

    expect(JSON.stringify(body)).not.toContain('detalle interno');
  });
});
