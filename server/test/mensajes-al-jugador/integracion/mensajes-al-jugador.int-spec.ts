import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../src/compartido/aplicacion/cifrador.port';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { ContarHechosUseCase } from '../../../src/modulos/mensajes-al-jugador/aplicacion/contar-hechos.use-case';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { escenarioDeCancelacion } from '../../reservas/fabricas/reserva-para-cancelar';

const HORA = 3_600_000;

describe('Mensajes al jugador', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let escenario: Awaited<ReturnType<typeof escenarioDeCancelacion>>;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    escenario = await escenarioDeCancelacion(app, prisma);
  });
  afterEach(() => app.close());

  const contar = () => app.get(ContarHechosUseCase).ejecutar();
  const aceptarWhatsapp = () =>
    prisma.usuario.update({
      where: { id: escenario.titularId },
      data: { avisosPorWhatsappDesde: new Date() },
    });
  const avisar = (codigo: string, creadoEn = new Date()) =>
    prisma.aviso.create({
      data: {
        destinatarioId: escenario.titularId,
        tipo: 'RESERVA_PAGADA',
        referencia: codigo,
        creadoEn,
      },
    });

  it('cuenta la reserva confirmada y el check-in una sola vez, aunque dos vueltas corran a la vez', async () => {
    await aceptarWhatsapp();
    const reserva = await escenario.reservaEn(0.4);
    await avisar(reserva.codigo);

    await Promise.all([contar(), contar()]);
    await contar();

    const mensajes = await prisma.mensajeAlJugador.findMany({
      orderBy: { clave: 'asc' },
    });
    expect(mensajes.map(({ clave, tipo }) => [clave, tipo])).toEqual([
      [`aviso:1`, 'RESERVA_CONFIRMADA'],
      [`check_in:${reserva.id}`, 'CHECK_IN'],
    ]);
    const correos = await prisma.correoSaliente.findMany({
      orderBy: { id: 'asc' },
    });
    expect(correos.map(({ asunto }) => asunto)).toEqual([
      `Tu reserva ${reserva.codigo} está confirmada`,
      expect.stringMatching(/^Ya puedes hacer check-in: Cancha/),
    ]);
    const whatsapps = await prisma.whatsappSaliente.findMany();
    expect(whatsapps).toHaveLength(2);
    expect(
      whatsapps.every(
        ({ estado, codigoDeMeta }) => estado === 'ENVIADO' && codigoDeMeta,
      ),
    ).toBe(true);
  });

  it('el celular y los parámetros del WhatsApp se guardan cifrados y atados a su columna', async () => {
    await aceptarWhatsapp();
    const reserva = await escenario.reservaEn(0.4);

    await contar();

    const cifrador = app.get<Cifrador>(CIFRADOR);
    const titular = await prisma.usuario.findUniqueOrThrow({
      where: { id: escenario.titularId },
    });
    const celular = cifrador.descifrar(titular.celularCifrado ?? '');
    const [fila] = await prisma.whatsappSaliente.findMany();
    expect(fila.destinatarioCifrado).toMatch(/^v2:/);
    expect(fila.parametrosCifrados).toMatch(/^v2:/);
    expect(fila.destinatarioCifrado).not.toContain(celular);
    expect(fila.parametrosCifrados).not.toContain(reserva.codigo);
    expect(
      cifrador.descifrar(
        fila.destinatarioCifrado,
        'whatsapp_saliente.destinatario_cifrado',
      ),
    ).toBe(`51${celular}`);
    expect(() =>
      cifrador.descifrar(
        fila.destinatarioCifrado,
        'whatsapp_saliente.parametros_cifrados',
      ),
    ).toThrow();
  });

  it('sin permiso de WhatsApp solo manda el correo', async () => {
    await prisma.usuario.update({
      where: { id: escenario.titularId },
      data: { avisosPorWhatsappDesde: null },
    });
    await escenario.reservaEn(0.4);

    await contar();

    expect(await prisma.correoSaliente.count()).toBe(1);
    expect(await prisma.whatsappSaliente.count()).toBe(0);
  });

  it('no cuenta los avisos de hace más de 6 horas', async () => {
    const reserva = await escenario.reservaEn(48);
    await avisar(reserva.codigo, new Date(Date.now() - 7 * HORA));

    await contar();

    expect(await prisma.mensajeAlJugador.count()).toBe(0);
  });

  it('la base rechaza un WhatsApp sin cifrar', async () => {
    const reserva = await escenario.reservaEn(48);
    const mensaje = await prisma.mensajeAlJugador.create({
      data: {
        clave: `prueba:${reserva.id}`,
        tipo: 'CHECK_IN',
        titularId: escenario.titularId,
      },
    });

    await expect(
      prisma.whatsappSaliente.create({
        data: {
          mensajeId: mensaje.id,
          destinatarioCifrado: '51987654321',
          plantilla: 'x',
          parametrosCifrados: '[]',
          proximoIntentoEn: new Date(),
        },
      }),
    ).rejects.toThrow(/whatsapp_saliente_cifrado_check/);
  });
});
