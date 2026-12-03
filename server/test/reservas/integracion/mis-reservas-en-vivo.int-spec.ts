import type { AddressInfo } from 'node:net';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { io, type Socket } from 'socket.io-client';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { RUTA_DEL_TIEMPO_REAL } from '../../../src/compartido/infraestructura/tiempo-real/ruta-del-tiempo-real';
import { AvisosGateway } from '../../../src/modulos/avisos/infraestructura/tiempo-real/avisos.gateway';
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
  let otroId: number;
  let reserva: Awaited<ReturnType<typeof guardarReserva>>;
  const sockets: Socket[] = [];

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    const local = await prepararElLocal(app);
    titular = await unJugadorMas(app, 1);
    otro = await unJugadorMas(app, 2);
    const jugadores = await prisma.usuario.findMany({
      where: { rol: 'JUGADOR' },
      orderBy: { id: 'asc' },
      select: { id: true },
    });
    const titularId = jugadores[0].id;
    otroId = jugadores[1].id;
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

  async function conectar(cookie: string, usuarioId: number): Promise<Socket> {
    const { port } = app.getHttpServer().address() as AddressInfo;
    const socket = io(`http://localhost:${port}/avisos`, {
      path: RUTA_DEL_TIEMPO_REAL,
      addTrailingSlash: false,
      transports: ['websocket'],
      extraHeaders: { cookie },
    });
    sockets.push(socket);
    // El transporte conecta antes de que el gateway valide la sesión y una el
    // socket a su sala. Un aviso dirigido confirma que la sala está lista.
    const gateway = app.get(AvisosGateway);
    await new Promise<void>((listo, fallar) => {
      const emitir = () => gateway.avisarA(usuarioId, 'avisos');
      const intervalo = setInterval(emitir, 20);
      const limite = setTimeout(() => {
        clearInterval(intervalo);
        socket.off('avisos', confirmar);
        fallar(new Error('El socket no recibió el aviso de su sala.'));
      }, 3000);
      function confirmar() {
        clearInterval(intervalo);
        clearTimeout(limite);
        listo();
      }
      socket.once('avisos', confirmar);
      emitir();
    });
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
    const delTitular = await conectar(titular, reserva.titularId);
    const delOtro = await conectar(otro, otroId);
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
    const socket = await conectar(titular, reserva.titularId);
    const aviso = llega(socket);

    await prisma.reserva.update({
      where: { id: reserva.id },
      data: { estado: 'EN_JUEGO' },
    });

    expect(await aviso).toBe(true);
  });

  it('el cargo por material avisa al titular', async () => {
    const socket = await conectar(titular, reserva.titularId);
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
