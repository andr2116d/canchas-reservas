import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { ExpirarReservasVencidasUseCase } from '../../../src/modulos/reservas/aplicacion/expirar-reservas-vencidas.use-case';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import {
  prepararElLocal,
  separarALas19,
  unJugadorMas,
} from '../../reservas/fabricas/local-listo';
import { unaParte } from '../fabricas/parte-del-pago';

describe('Reservas que vencen con una parte pagada', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let local: Awaited<ReturnType<typeof prepararElLocal>>;
  let jugador: string;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    local = await prepararElLocal(app);
    jugador = await unJugadorMas(app, 1);
  });
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());
  const separar = (cookie: string) =>
    api()
      .post('/api/reservas')
      .set('Cookie', cookie)
      .send(separarALas19(local.canchas[0].id));
  const pagarDelTotal = async (codigo: string, monto: string) =>
    api()
      .post(`/api/reservas/${codigo}/pago`)
      .set('Cookie', jugador)
      .send(unaParte({ objetivo: 'TOTAL', monto }))
      .expect(200);
  const vencer = (codigo: string) =>
    prisma.reserva.update({
      where: { codigo },
      data: { venceEn: new Date(Date.now() - 1000) },
    });
  const estadoDe = (codigo: string) =>
    prisma.reserva.findUniqueOrThrow({
      where: { codigo },
      select: { estado: true, venceEn: true, expiradaEn: true },
    });
  const expirar = () => app.get(ExpirarReservasVencidasUseCase).ejecutar();

  it('con el adelanto cubierto queda confirmada y el resto se paga en el local', async () => {
    const { codigo } = (await separar(jugador).expect(201)).body;
    await pagarDelTotal(codigo, '40');
    await vencer(codigo);

    expect(await expirar()).toBe(0);

    expect(await estadoDe(codigo)).toEqual({
      estado: 'CONFIRMADA',
      venceEn: null,
      expiradaEn: null,
    });
  });

  it('con menos que el adelanto expira', async () => {
    const { codigo } = (await separar(jugador).expect(201)).body;
    await pagarDelTotal(codigo, '15');
    await vencer(codigo);

    expect(await expirar()).toBe(1);

    expect((await estadoDe(codigo)).estado).toBe('EXPIRADA');
  });

  it('quien separa el mismo turno no se queda con el de una reserva con el adelanto pagado', async () => {
    const { codigo } = (await separar(jugador).expect(201)).body;
    await pagarDelTotal(codigo, '40');
    await vencer(codigo);
    const otro = await unJugadorMas(app, 2);

    await separar(otro).expect(409);
    await expirar();

    expect((await estadoDe(codigo)).estado).toBe('CONFIRMADA');
  });
});
