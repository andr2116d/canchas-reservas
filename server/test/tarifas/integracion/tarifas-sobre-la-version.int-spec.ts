import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeAdministrador } from '../../compartido/soporte/sesiones-de-prueba';

const FUTBOL_7 = {
  precioDia: '50',
  precioNoche: '100',
  duracionDelTurno: '3',
  ofreceTurnoCorto: false,
};

describe('Tarifas guardadas sobre la versión leída', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let administrador: string;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    administrador = await sesionDeAdministrador(app);
  });
  afterEach(() => app.close());

  const definir = (
    tipo: string,
    datos: object = FUTBOL_7,
    versionLeida: number | null = null,
  ) =>
    request(app.getHttpServer())
      .put(`/api/tarifas/${tipo}`)
      .send({ ...datos, versionLeida });

  it('no pisa la tarifa que otra persona guardó: responde 409 con la vigente', async () => {
    const { body: otra } = await definir('FUTBOL_7')
      .set('Cookie', administrador)
      .expect(200);

    const { body } = await definir('FUTBOL_7', {
      ...FUTBOL_7,
      precioNoche: '120',
    })
      .set('Cookie', administrador)
      .expect(409);

    expect(body.mensaje).toBe(
      'La tarifa de fútbol 7 cambió mientras se editaba: ahora es de S/ 50.00 de día y S/ 100.00 de noche, con turnos de 3 h. Revísala y guarda otra vez.',
    );
    expect(body.errores).toEqual({});
    expect(body.datos).toEqual({
      version: otra.vigente.version,
      precioDia: '50.00',
      precioNoche: '100.00',
      duracionDelTurnoHoras: 3,
      ofreceTurnoCorto: false,
    });
    expect(await prisma.tarifaDeCancha.count()).toBe(1);
  });

  it('la versión de fútbol 7 no sirve para guardar fútbol 5, y cada tipo guarda en paralelo', async () => {
    const { body: futbol7 } = await definir('FUTBOL_7')
      .set('Cookie', administrador)
      .expect(200);

    await definir('FUTBOL_5', FUTBOL_7, futbol7.vigente.version as number)
      .set('Cookie', administrador)
      .expect(409);
    const [a, b] = await Promise.all([
      definir('FUTBOL_5', { ...FUTBOL_7, precioDia: '40' }).set(
        'Cookie',
        administrador,
      ),
      definir(
        'FUTBOL_7',
        { ...FUTBOL_7, precioDia: '45' },
        futbol7.vigente.version as number,
      ).set('Cookie', administrador),
    ]);

    expect([a.status, b.status]).toEqual([200, 200]);
    expect(await prisma.tarifaDeCancha.count()).toBe(3);
  });
});
