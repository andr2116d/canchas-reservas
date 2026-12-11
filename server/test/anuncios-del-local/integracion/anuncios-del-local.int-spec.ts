import type { NestExpressApplication } from '@nestjs/platform-express';
import { fechaEnLima, momentoEnLima, sumarAFecha } from '../../../src/compartido/dominio/momento-en-lima';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { ALTAVOZ_DEL_LOCAL } from '../../../src/modulos/anuncios-del-local/aplicacion/altavoz-del-local.port';
import { AnunciarEnElLocalUseCase } from '../../../src/modulos/anuncios-del-local/aplicacion/anunciar-en-el-local.use-case';
import { ESCUCHA_DE_ANUNCIOS } from '../../../src/modulos/anuncios-del-local/infraestructura/tareas/anuncios-del-local.tarea';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import {
  prepararElLocal,
  unJugadorMas,
} from '../../reservas/fabricas/local-listo';
import { guardarReserva } from '../../reservas/fabricas/reserva-de-prueba';
import { AltavozDePrueba } from '../dobles/anuncios-en-memoria';

const hace = (minutos: number) => new Date(Date.now() - minutos * 60_000);

describe('Anuncios del local', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let altavoz: AltavozDePrueba;
  let cancha: { id: number; nombre: string };

  beforeEach(async () => {
    altavoz = new AltavozDePrueba();
    ({ app, prisma } = await crearAppDePrueba((modulo) =>
      modulo
        .overrideProvider(ALTAVOZ_DEL_LOCAL)
        .useValue(altavoz)
        // La prueba decide cuándo anunciar: sin escuchar los cambios de la base.
        .overrideProvider(ESCUCHA_DE_ANUNCIOS)
        .useValue({
          escuchar: async () => {},
          dejarDeEscuchar: async () => {},
        }),
    ));
    await limpiarTablas(prisma);
    const local = await prepararElLocal(app);
    await unJugadorMas(app, 1);
    cancha = await prisma.cancha.findUniqueOrThrow({
      where: { id: local.canchas[0].id },
      select: { id: true, nombre: true },
    });
  });
  afterEach(() => app.close());

  const anunciar = () => app.get(AnunciarEnElLocalUseCase).ejecutar();

  async function turnoQueEmpiezaAhora() {
    const reserva = await guardarReserva(prisma, {
      canchaId: cancha.id,
      inicio: hace(1).toISOString(),
      estado: 'EN_JUEGO',
    });
    await prisma.reserva.update({
      where: { id: reserva.id },
      data: {
        checkInEn: hace(2),
        checkInPorId: reserva.titularId,
        creadoEn: hace(60),
      },
    });
    return reserva;
  }

  it('dice la llegada y el inicio del turno con el primer nombre, una sola vez', async () => {
    await turnoQueEmpiezaAhora();

    await anunciar();
    await anunciar();

    expect(altavoz.dichos).toEqual([
      `Valeria llegó para su turno en la ${cancha.nombre}.`,
      `Empieza el turno de Valeria en la ${cancha.nombre}. ¡Buen partido!`,
    ]);
  });

  it('dos vueltas a la vez dicen cada anuncio una sola vez', async () => {
    await turnoQueEmpiezaAhora();

    await Promise.all([anunciar(), anunciar(), anunciar()]);

    expect(altavoz.dichos).toHaveLength(2);
  });

  it('guarda solo la clave de cada anuncio, sin el texto ni el nombre', async () => {
    const reserva = await turnoQueEmpiezaAhora();

    await anunciar();

    const filas = await prisma.anuncioDelLocal.findMany({
      orderBy: { id: 'asc' },
    });
    expect(filas.map(({ clave, estado }) => ({ clave, estado }))).toEqual([
      { clave: `LLEGADA:${reserva.codigo}`, estado: 'ENVIADO' },
      { clave: `INICIO_DEL_TURNO:${reserva.codigo}`, estado: 'ENVIADO' },
    ]);
    expect(JSON.stringify(filas)).not.toContain('Valeria');
  });

  it('una reserva nueva se anuncia; una creada hace rato y para otro día, no', async () => {
    const manana = new Date(Date.now() + 26 * 3_600_000).toISOString();
    const vieja = await guardarReserva(prisma, {
      canchaId: cancha.id,
      inicio: manana,
    });
    await prisma.reserva.update({
      where: { id: vieja.id },
      data: { creadoEn: hace(60) },
    });
    await guardarReserva(prisma, {
      canchaId: cancha.id,
      inicio: new Date(Date.now() + 50 * 3_600_000).toISOString(),
      estado: 'PENDIENTE_DE_PAGO',
    });

    await anunciar();

    expect(altavoz.dichos).toHaveLength(1);
    expect(altavoz.dichos[0]).toMatch(
      /^Nueva reserva de Valeria: .+\. Falta el pago\.$/,
    );
  });

  it('anuncia la reserva confirmada cuando su pago en línea la confirma', async () => {
    const reserva = await guardarReserva(prisma, {
      canchaId: cancha.id,
      inicio: momentoEnLima(sumarAFecha(fechaEnLima(new Date()), { dias: 1 }), '18:00').toISOString(),
    });
    await prisma.reserva.update({
      where: { id: reserva.id },
      data: { creadoEn: hace(30) },
    });
    await prisma.aviso.createMany({
      data: [reserva.titularId, reserva.titularId].map((destinatarioId) => ({
        destinatarioId,
        tipo: 'RESERVA_PAGADA' as const,
        referencia: reserva.codigo,
        creadoEn: hace(1),
      })),
    });

    await anunciar();
    await anunciar();

    expect(altavoz.dichos).toEqual([
      expect.stringMatching(
        /^La reserva de Valeria quedó pagada y confirmada: .+, mañana a las .+\.$/,
      ),
    ]);
  });

  it('si el altavoz falla, el anuncio queda para reintentarlo', async () => {
    const reserva = await turnoQueEmpiezaAhora();
    altavoz.falla = true;
    await anunciar();

    altavoz.falla = false;
    await anunciar();

    expect(altavoz.dichos).toHaveLength(2);
    const llegada = await prisma.anuncioDelLocal.findUniqueOrThrow({
      where: { clave: `LLEGADA:${reserva.codigo}` },
    });
    expect(llegada).toMatchObject({ estado: 'ENVIADO', intentos: 2 });
  });
});
