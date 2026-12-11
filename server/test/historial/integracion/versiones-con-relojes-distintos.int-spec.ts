import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeAdministrador } from '../../compartido/soporte/sesiones-de-prueba';

/** La segunda versión se guarda con una hora anterior, como en una instancia con el reloj atrasado. */
const PRIMERA = new Date('2026-12-10T15:00:05.000Z');
const SEGUNDA = new Date('2026-12-10T15:00:00.000Z');

interface Caso {
  categoria: string;
  ruta: string;
  agregar: (
    prisma: PrismaService,
    autor: number,
    en: Date,
    valor: number,
  ) => Promise<unknown>;
  vigente: (cuerpo: unknown) => number | undefined;
}

const SIETE_DIAS = [
  'LUNES',
  'MARTES',
  'MIERCOLES',
  'JUEVES',
  'VIERNES',
  'SABADO',
  'DOMINGO',
] as const;

const CASOS: Caso[] = [
  {
    categoria: 'TARIFAS',
    ruta: '/api/tarifas',
    agregar: (prisma, guardadaPorId, guardadaEn, precio) =>
      prisma.tarifaDeCancha.create({
        data: {
          tipoDeCancha: 'FUTBOL_5',
          precioDia: precio,
          precioNoche: 100,
          duracionDelTurnoHoras: 1,
          ofreceTurnoCorto: false,
          guardadaPorId,
          guardadaEn,
        },
      }),
    vigente: (cuerpo) =>
      Number(
        (cuerpo as { tarifas: { vigente?: { precioDia: string } }[] })
          .tarifas[0].vigente?.precioDia,
      ),
  },
  {
    categoria: 'CANCELACION',
    ruta: '/api/cancelacion/regla',
    agregar: (prisma, guardadaPorId, guardadaEn, porcentaje) =>
      prisma.reglaDeCancelacion.create({
        data: {
          guardadaPorId,
          guardadaEn,
          rangos: {
            create: [{ desdeHoras: 0, porcentaje, ofreceCredito: false }],
          },
        },
      }),
    vigente: (cuerpo) =>
      (cuerpo as { vigente?: { rangos: { porcentaje: number }[] } }).vigente
        ?.rangos[0].porcentaje,
  },
  {
    categoria: 'HORARIO',
    ruta: '/api/horario',
    // 40 y 60 se guardan como la noche desde las 18:40 y desde las 19:00.
    agregar: (prisma, guardadoPorId, guardadoEn, valor) =>
      prisma.horarioDeAtencion.create({
        data: {
          minutoDeInicioDeLaNoche: valor === 40 ? 18 * 60 + 40 : 19 * 60,
          guardadoPorId,
          guardadoEn,
          dias: {
            create: SIETE_DIAS.map((dia) => ({
              dia,
              minutoDeApertura: 8 * 60,
              minutoDeCierre: 22 * 60,
            })),
          },
        },
      }),
    vigente: (cuerpo) =>
      (cuerpo as { vigente?: { inicioDeLaNoche: string } }).vigente
        ?.inicioDeLaNoche === '19:00'
        ? 60
        : 40,
  },
  {
    categoria: 'ADELANTO',
    ruta: '/api/adelanto',
    agregar: (prisma, guardadoPorId, guardadoEn, porcentaje) =>
      prisma.adelantoMinimo.create({
        data: { porcentaje, guardadoPorId, guardadoEn },
      }),
    vigente: (cuerpo) =>
      (cuerpo as { vigente?: { porcentaje: number } }).vigente?.porcentaje,
  },
  {
    categoria: 'PLAZO_DE_PAGO',
    ruta: '/api/plazo-de-pago',
    agregar: (prisma, guardadoPorId, guardadoEn, minutos) =>
      prisma.plazoDePago.create({
        data: { minutos, guardadoPorId, guardadoEn },
      }),
    vigente: (cuerpo) =>
      (cuerpo as { vigente?: { minutos: number } }).vigente?.minutos,
  },
  {
    categoria: 'VENTANA_DE_LLEGADA',
    ruta: '/api/ventana-de-llegada',
    agregar: (prisma, guardadoPorId, guardadoEn, minutosAntes) =>
      prisma.ventanaDeLlegada.create({
        data: { minutosAntes, minutosDespues: 15, guardadoPorId, guardadoEn },
      }),
    vigente: (cuerpo) =>
      (cuerpo as { vigente?: { minutosAntes: number } }).vigente?.minutosAntes,
  },
];

describe.each(CASOS)(
  'Versiones de $categoria guardadas con relojes distintos',
  (caso) => {
    let app: NestExpressApplication;
    let prisma: PrismaService;
    let administrador: string;

    beforeEach(async () => {
      ({ app, prisma } = await crearAppDePrueba());
      await limpiarTablas(prisma);
      administrador = await sesionDeAdministrador(app);
      const { id } = await prisma.usuario.findFirstOrThrow({
        where: { rol: 'ADMINISTRADOR' },
      });
      await caso.agregar(prisma, id, PRIMERA, 40);
      await caso.agregar(prisma, id, SEGUNDA, 60);
    });
    afterEach(() => app.close());

    const api = () => request(app.getHttpServer());

    it('rige la última que se agregó, aunque su hora sea anterior', async () => {
      const { body } = await api()
        .get(caso.ruta)
        .set('Cookie', administrador)
        .expect(200);

      expect(caso.vigente(body)).toBe(60);
    });

    it('el historial la muestra como el cambio de la anterior a la nueva', async () => {
      const { body } = await api()
        .get('/api/historial')
        .query({ categoria: caso.categoria, orden: 'ANTIGUOS' })
        .set('Cookie', administrador)
        .expect(200);

      const edicion = (
        body.registros as {
          accion: string;
          detalle: { antes: string | null; despues: string | null }[];
        }[]
      ).find((registro) => registro.accion === 'EDICION');
      // El cambio va de la versión agregada primero (40) a la última (60), aunque su hora sea anterior.
      expect(
        edicion?.detalle.some(
          ({ antes, despues }) =>
            /40/.test(antes ?? '') && /60|19:00/.test(despues ?? ''),
        ),
      ).toBe(true);
    });
  },
);
