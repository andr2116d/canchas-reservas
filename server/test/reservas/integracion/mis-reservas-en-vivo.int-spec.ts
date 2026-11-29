import type { AddressInfo } from 'node:net';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { io, type Socket } from 'socket.io-client';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { RUTA_DEL_TIEMPO_REAL } from '../../../src/compartido/infraestructura/tiempo-real/ruta-del-tiempo-real';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { dentroDe } from '../../compartido/soporte/fechas-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { prepararElLocal, unJugadorMas } from '../fabricas/local-listo';
import { guardarReserva } from '../fabricas/reserva-de-prueba';

// Si el aviso no llega en este tiempo, no llegó.
const ESPERA_MS = 1500;

describe('Mis reservas en vivo', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let titular: string;
  let otro: string;
  let reserva: Awaited<ReturnType<typeof guardarReserva>>;
  const sockets: Socket[] = [];

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    const local = await prepararElLocal(app);
    titular = await unJugadorMas(app, 1);
    otro = await unJugadorMas(app, 2);
    const titularId = (
      await prisma.usuario.findFirstOrThrow({
        where: { rol: 'JUGADOR' },
        orderBy: { id: 'asc' },
      })
    ).id;
    reserva = await guardarReserva(prisma, {
      canchaId: local.canchas[0].id,
      inicio: `${dentroDe(2)}T19:00:00-05:00`,
      titularId,
    });
    await app.listen(0);
  });
  afterEach(async () => {
    sockets.splice(0).forEach((s) => s.close());
    await app.close();
  });

  async function conectar(cookie: string): Promise<Socket> {
    const { port } = app.getHttpServer().address() as AddressInfo;
    const socket = io(`http://localhost:${port}/avisos`, {
      path: RUTA_DEL_TIEMPO_REAL,
      addTrailingSlash: false,
      transports: ['websocket'],
      extraHeaders: { cookie },
    });
    sockets.push(socket);
    await new Promise<void>((listo) => socket.once('connect', () => listo()));
    return socket;
  }
  const llega = (socket: Socket) =>
    new Promise<boolean>((listo) => {
      const tiempo = setTimeout(() => listo(false), ESPERA_MS);
      socket.once('reservas', () => {
        clearTimeout(tiempo);
        listo(true);
      });
    });

  it('un pago nuevo avisa solo al titular de la reserva', async () => {
    const delTitular = await conectar(titular);
    const delOtro = await conectar(otro);
    const avisos = Promise.all([llega(delTitular), llega(delOtro)]);

    await prisma.pago.create({
      data: {
        reservaId: reserva.id,
        concepto: 'ADELANTO',
        monto: '30.00',
        metodo: 'EFECTIVO',
        registradoPorId: reserva.titularId,
        registradoEn: new Date(),
      },
    });

    expect(await avisos).toEqual([true, false]);
  });

  it('un cambio de estado de la reserva avisa al titular', async () => {
    const socket = await conectar(titular);
    const aviso = llega(socket);

    await prisma.reserva.update({
      where: { id: reserva.id },
      data: { estado: 'EN_JUEGO' },
    });

    expect(await aviso).toBe(true);
  });

  it('el cargo por material avisa al titular', async () => {
    const socket = await conectar(titular);
    const aviso = llega(socket);

    await prisma.devolucionDeMaterial.create({
      data: {
        reservaId: reserva.id,
        registradaPorId: reserva.titularId,
        registradaEn: new Date(),
        total: '0',
        estadoDelCargo: 'SIN_CARGO',
      },
    });

    expect(await aviso).toBe(true);
  });
});
