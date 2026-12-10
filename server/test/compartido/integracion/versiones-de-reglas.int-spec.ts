import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../soporte/crear-app-de-prueba';
import { limpiarTablas } from '../soporte/limpiar-tablas';
import { sesionDeAdministrador } from '../soporte/sesiones-de-prueba';

const DIAS = [
  'LUNES',
  'MARTES',
  'MIERCOLES',
  'JUEVES',
  'VIERNES',
  'SABADO',
  'DOMINGO',
];

const NO_SE_EDITAN =
  'Las versiones de las reglas del local no se editan ni se borran.';

describe('Las versiones de las reglas del local solo se agregan', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    const administrador = await sesionDeAdministrador(app);
    const guardar = (ruta: string, cuerpo: object) =>
      request(app.getHttpServer())
        .put(ruta)
        .set('Cookie', administrador)
        .send(cuerpo)
        .expect(200);
    await guardar('/api/horario', {
      inicioDeLaNoche: '18:00',
      dias: DIAS.map((dia) => ({
        dia,
        abierto: true,
        abre: '16:00',
        cierra: '22:00',
      })),
    });
    await guardar('/api/tarifas/FUTBOL_5', {
      precioDia: '60',
      precioNoche: '80',
      duracionDelTurno: '1',
      ofreceTurnoCorto: false,
    });
    await guardar('/api/cancelacion/regla', {
      rangos: [
        { desdeHoras: '24', porcentaje: '100', ofreceCredito: true },
        { desdeHoras: '0', porcentaje: '0', ofreceCredito: false },
      ],
    });
    const { id: guardadoPorId } = await prisma.usuario.findFirstOrThrow({
      where: { rol: 'ADMINISTRADOR' },
    });
    await prisma.adelantoMinimo.create({
      data: { porcentaje: 50, guardadoPorId },
    });
    await prisma.plazoDePago.create({ data: { minutos: 20, guardadoPorId } });
    await prisma.ventanaDeLlegada.create({
      data: { minutosAntes: 30, minutosDespues: 15, guardadoPorId },
    });
  });
  afterAll(() => app.close());

  const TABLAS = [
    'tarifa_de_cancha',
    'horario_de_atencion',
    'regla_de_cancelacion',
    'adelanto_minimo',
    'plazo_de_pago',
    'ventana_de_llegada',
  ];

  it.each(TABLAS)('la base no deja editar una versión de %s', async (tabla) => {
    await expect(
      prisma.$executeRawUnsafe(`UPDATE "${tabla}" SET id = id`),
    ).rejects.toThrow(NO_SE_EDITAN);
  });

  it.each(TABLAS)('la base no deja borrar una versión de %s', async (tabla) => {
    await expect(
      prisma.$executeRawUnsafe(`DELETE FROM "${tabla}"`),
    ).rejects.toThrow(NO_SE_EDITAN);
    const [{ total }] = await prisma.$queryRawUnsafe<{ total: bigint }[]>(
      `SELECT count(*) AS total FROM "${tabla}"`,
    );
    expect(Number(total)).toBe(1);
  });
});
