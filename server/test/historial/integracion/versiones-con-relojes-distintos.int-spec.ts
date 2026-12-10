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
  vigente: (cuerpo: {
    vigente?: Record<string, number> | null;
  }) => number | undefined;
  campo: string;
}

const CASOS: Caso[] = [
  {
    categoria: 'ADELANTO',
    ruta: '/api/adelanto',
    agregar: (prisma, guardadoPorId, guardadoEn, porcentaje) =>
      prisma.adelantoMinimo.create({
        data: { porcentaje, guardadoPorId, guardadoEn },
      }),
    vigente: (cuerpo) => cuerpo.vigente?.porcentaje,
    campo: 'Porcentaje del turno',
  },
  {
    categoria: 'PLAZO_DE_PAGO',
    ruta: '/api/plazo-de-pago',
    agregar: (prisma, guardadoPorId, guardadoEn, minutos) =>
      prisma.plazoDePago.create({
        data: { minutos, guardadoPorId, guardadoEn },
      }),
    vigente: (cuerpo) => cuerpo.vigente?.minutos,
    campo: 'Minutos para pagar',
  },
  {
    categoria: 'VENTANA_DE_LLEGADA',
    ruta: '/api/ventana-de-llegada',
    agregar: (prisma, guardadoPorId, guardadoEn, minutosAntes) =>
      prisma.ventanaDeLlegada.create({
        data: { minutosAntes, minutosDespues: 15, guardadoPorId, guardadoEn },
      }),
    vigente: (cuerpo) => cuerpo.vigente?.minutosAntes,
    campo: 'Antes del inicio',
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
          detalle: { campo: string; antes: string; despues: string }[];
        }[]
      ).find((registro) => registro.accion === 'EDICION');
      expect(edicion?.detalle).toContainEqual(
        expect.objectContaining({ campo: caso.campo }),
      );
      const cambio = edicion?.detalle.find((d) => d.campo === caso.campo);
      expect(cambio?.antes).toMatch(/^40/);
      expect(cambio?.despues).toMatch(/^60/);
    });
  },
);
