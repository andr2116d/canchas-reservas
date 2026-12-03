import type { NestExpressApplication } from '@nestjs/platform-express';
import { CronExpression, SchedulerRegistry } from '@nestjs/schedule';
import type { TestingModuleBuilder } from '@nestjs/testing';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { DevolverPagosDeVencidasUseCase } from '../../../src/modulos/pagos/aplicacion/devolver-pagos-de-vencidas.use-case';
import { PASARELA_DE_PAGOS } from '../../../src/modulos/pagos/aplicacion/pasarela-de-pagos.port';
import { DemostracionPasarelaDePagosAdapter } from '../../../src/modulos/pagos/infraestructura/pasarela/demostracion-pasarela-de-pagos.adapter';
import { ExpirarReservasVencidasUseCase } from '../../../src/modulos/reservas/aplicacion/expirar-reservas-vencidas.use-case';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { escenarioDeCancelacion } from '../../reservas/fabricas/reserva-para-cancelar';
import { unaParte } from '../fabricas/parte-del-pago';

describe('Devolver lo pagado en línea de una reserva vencida', () => {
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
    await request(app.getHttpServer())
      .post(`/api/reservas/${reserva.codigo}/pago`)
      .set('Cookie', escenario.jugador)
      .send(unaParte({ objetivo: 'TOTAL', monto: '15' }))
      .expect(200);
    await prisma.reserva.update({
      where: { id: reserva.id },
      data: { venceEn: new Date(Date.now() - 1000) },
    });
    await app.get(ExpirarReservasVencidasUseCase).ejecutar();
  }
  afterEach(() => app.close());

  const devolver = () => app.get(DevolverPagosDeVencidasUseCase).ejecutar();
  const devoluciones = () =>
    prisma.devolucionEnLinea.findMany({ orderBy: { id: 'asc' } });

  it('la tarea corre cada minuto', async () => {
    await levantar();

    const tarea = app
      .get(SchedulerRegistry)
      .getCronJob('devoluciones-de-vencidas');

    expect(tarea.cronTime.source).toBe(CronExpression.EVERY_MINUTE);
  });

  it('devuelve cada cobro al mismo medio una sola vez y avisa al titular', async () => {
    await levantar();

    expect(await devolver()).toBe(1);
    expect(await devolver()).toBe(0);

    const [devuelta, ...otras] = await devoluciones();
    expect(otras).toEqual([]);
    expect(devuelta).toMatchObject({
      motivo: 'VENCIMIENTO',
      estado: 'DEVUELTA',
      codigoDeDevolucion: expect.stringMatching(/^demo_dev_demo_/),
      intentos: 1,
    });
    expect(String(devuelta.monto)).toBe('15');
    const avisos = await prisma.aviso.findMany({
      where: { tipo: 'DEVOLUCION_REGISTRADA', referencia: reserva.codigo },
    });
    expect(avisos.map(({ destinatarioId }) => destinatarioId)).toEqual([
      escenario.titularId,
    ]);
  });

  it('dos vueltas a la vez, como dos instancias del server, devuelven una sola vez', async () => {
    await levantar();

    const hechas = await Promise.all([devolver(), devolver(), devolver()]);

    expect(hechas.reduce((total, n) => total + n, 0)).toBe(1);
    expect(await devoluciones()).toHaveLength(1);
  });

  it('si la pasarela falla, la deja pendiente con el intento anotado y sin avisar', async () => {
    const pasarela = new DemostracionPasarelaDePagosAdapter();
    pasarela.devolver = () => Promise.reject(new Error('Culqi no respondió.'));
    await levantar((constructor) =>
      constructor.overrideProvider(PASARELA_DE_PAGOS).useValue(pasarela),
    );

    expect(await devolver()).toBe(0);

    expect(await devoluciones()).toEqual([
      expect.objectContaining({
        estado: 'PENDIENTE',
        intentos: 1,
        mensaje: 'Culqi no respondió.',
        resueltaEn: null,
      }),
    ]);
    expect(
      await prisma.aviso.count({ where: { tipo: 'DEVOLUCION_REGISTRADA' } }),
    ).toBe(0);
  });

  it('la base no deja repetir una devolución ni cambiar una hecha', async () => {
    await levantar();
    await devolver();
    const [hecha] = await devoluciones();

    await expect(
      prisma.devolucionEnLinea.create({
        data: {
          intentoDePagoId: hecha.intentoDePagoId,
          motivo: 'VENCIMIENTO',
          monto: '1.00',
        },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.devolucionEnLinea.update({
        where: { id: hecha.id },
        data: { monto: '1.00' },
      }),
    ).rejects.toThrow();
  });
});
