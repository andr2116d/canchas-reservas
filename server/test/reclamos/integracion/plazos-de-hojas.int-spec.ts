import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import {
  fechaEnLima,
  sumarAFecha,
} from '../../../src/compartido/dominio/momento-en-lima';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { AvisarPlazosDeHojasUseCase } from '../../../src/modulos/reclamos/aplicacion/avisar-plazos-de-hojas.use-case';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeAdministrador } from '../../compartido/soporte/sesiones-de-prueba';
import { conDesafio } from '../../desafios/fabricas/desafio-resuelto';
import { unaHojaValida } from '../fabricas/datos-de-hoja';

const HOY = fechaEnLima(new Date());
const ANIO = HOY.slice(0, 4);
const numero = (n: number) => `${String(n).padStart(6, '0')}-${ANIO}`;

describe('avisos del plazo de las hojas', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  let administracion: string;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    administracion = await sesionDeAdministrador(app);
  });
  afterEach(() => app.close());

  const registrar = async () => {
    const hoja = await conDesafio(app, unaHojaValida());
    await request(app.getHttpServer())
      .post('/api/libro-de-reclamaciones')
      .send(hoja)
      .expect(201);
  };
  const vencerEl = (correlativo: number, fecha: string) =>
    prisma.$executeRaw`UPDATE hoja_de_reclamacion SET fecha_limite = ${fecha}::date
      WHERE correlativo = ${correlativo}`;
  const avisosDelPlazo = () =>
    prisma.aviso.findMany({
      where: { tipo: { in: ['RECLAMO_POR_VENCER', 'RECLAMO_VENCIDO'] } },
      select: { tipo: true, referencia: true },
      orderBy: { referencia: 'asc' },
    });

  it('avisa una sola vez de la vencida y de la que vence hoy, aunque la tarea corra dos veces', async () => {
    await registrar();
    await registrar();
    await registrar();
    await vencerEl(1, sumarAFecha(HOY, { dias: -1 }));
    await vencerEl(2, HOY);
    await vencerEl(3, sumarAFecha(HOY, { dias: 30 }));
    const avisar = app.get(AvisarPlazosDeHojasUseCase);

    await Promise.all([avisar.ejecutar(), avisar.ejecutar()]);
    await avisar.ejecutar();

    expect(await avisosDelPlazo()).toEqual([
      { tipo: 'RECLAMO_VENCIDO', referencia: numero(1) },
      { tipo: 'RECLAMO_POR_VENCER', referencia: numero(2) },
    ]);
  });

  it('una hoja respondida no avisa aunque su plazo haya pasado', async () => {
    await registrar();
    await vencerEl(1, sumarAFecha(HOY, { dias: -1 }));
    await request(app.getHttpServer())
      .post(`/api/reclamos/${numero(1)}/respuesta`)
      .set('Cookie', administracion)
      .send({ texto: 'Devolvimos el adelanto de S/ 40.00.' })
      .expect(200);

    await app.get(AvisarPlazosDeHojasUseCase).ejecutar();

    expect(await avisosDelPlazo()).toEqual([]);
  });
});
