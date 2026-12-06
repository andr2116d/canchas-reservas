import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeAdministrador } from '../../compartido/soporte/sesiones-de-prueba';
import { conDesafio } from '../../desafios/fabricas/desafio-resuelto';
import { unaHojaValida } from '../fabricas/datos-de-hoja';
import { sinLimitesDeHojasPorIp } from '../fabricas/limites-por-ip';

const RUTA = '/api/libro-de-reclamaciones';
const VICTIMA = 'victima@gmail.com';

describe('Libro de Reclamaciones · tope de copias y pico de hojas', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let restaurarLimites: () => void;

  beforeEach(async () => {
    // Este archivo prueba los topes del libro, no el límite por IP.
    restaurarLimites = sinLimitesDeHojasPorIp();
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
  });
  afterEach(async () => {
    restaurarLimites();
    await app.close();
  });

  const registrar = async (correo: string) => {
    const hoja = await conDesafio(app, unaHojaValida({ correo }));
    return request(app.getHttpServer()).post(RUTA).send(hoja).expect(201);
  };

  it('desde la cuarta hoja en 24 horas a un mismo correo la registra pero no le envía la copia', async () => {
    for (let i = 0; i < 3; i++) await registrar(VICTIMA);

    const { body } = await registrar('Victima@Gmail.com');

    expect(body.correosSinCopia).toEqual([VICTIMA]);
    expect(await prisma.hojaDeReclamacion.count()).toBe(4);
    expect(await prisma.correoSaliente.count()).toBe(3);
  });

  it('guarda el correo de la hoja solo como hash para contar sus copias', async () => {
    await registrar(VICTIMA);

    const fila = await prisma.hojaDeReclamacion.findFirstOrThrow();

    expect(fila.correoHash).toMatch(/^[A-Za-z0-9+/=_-]{20,}$/);
    expect(JSON.stringify(fila)).not.toContain(VICTIMA);
  });

  it('cinco hojas a la vez al mismo correo dejan exactamente tres copias', async () => {
    const respuestas = await Promise.all(
      Array.from({ length: 5 }, () => registrar(VICTIMA)),
    );

    expect(await prisma.correoSaliente.count()).toBe(3);
  });

  it('avisa a administración una sola vez cuando en una hora llegan 20 hojas', async () => {
    const administrador = await sesionDeAdministrador(app);
    for (let i = 0; i < 21; i++) await registrar(`c${i}@gmail.com`);

    const { body } = await request(app.getHttpServer())
      .get('/api/avisos')
      .set('Cookie', administrador)
      .expect(200);

    const picos = (body.avisos as { tipo: string }[]).filter(
      (a) => a.tipo === 'PICO_DE_HOJAS',
    );
    expect(picos).toHaveLength(1);
    // Registra 21 hojas una tras otra, cada una con su desafío: más que los 5 s por defecto.
  }, 30_000);
});
