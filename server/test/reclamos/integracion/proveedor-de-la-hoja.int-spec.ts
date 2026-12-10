import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeAdministrador } from '../../compartido/soporte/sesiones-de-prueba';
import { unosDatosDelLocal } from '../../datos-del-local/fabricas/datos-del-local-validos';
import { conDesafio } from '../../desafios/fabricas/desafio-resuelto';
import { unaHojaValida } from '../fabricas/datos-de-hoja';
import { guardarSobreLaVigente } from '../../compartido/soporte/guardar-sobre-la-vigente';

describe('Proveedor de cada hoja', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let administrador: string;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    administrador = await sesionDeAdministrador(app);
  });
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());
  const guardarLocal = async (cambios = {}) =>
    expect(
      (
        await guardarSobreLaVigente(
          app,
          administrador,
          '/api/datos-del-local',
          unosDatosDelLocal(cambios),
        )
      ).status,
    ).toBe(200);
  const registrarHoja = async () => {
    const hoja = await conDesafio(app, unaHojaValida());
    return (
      await api().post('/api/libro-de-reclamaciones').send(hoja).expect(201)
    ).body;
  };
  const verHoja = async (numero: string) =>
    (
      await api()
        .get(`/api/reclamos/${numero}`)
        .set('Cookie', administrador)
        .expect(200)
    ).body;

  it('la constancia lleva los datos del local vigentes y la hoja guarda su versión', async () => {
    await guardarLocal();

    const constancia = await registrarHoja();

    expect(constancia.proveedor).toEqual({
      razonSocial: 'Inversiones La Previa S.A.C.',
      ruc: '20131312955',
      direccion:
        'Av. América Sur 1234, Víctor Larco Herrera, Trujillo, La Libertad',
    });
    const hoja = await prisma.hojaDeReclamacion.findFirstOrThrow();
    const version = await prisma.datosDelLocal.findFirstOrThrow();
    expect(hoja.datosDelLocalId).toBe(version.id);
  });

  it('si los datos del local cambian, la hoja conserva los de su fecha y lo dice', async () => {
    await guardarLocal();
    const { numero } = await registrarHoja();
    await guardarLocal({
      razonSocial: 'La Previa E.I.R.L.',
      ruc: '10467793549',
    });

    expect((await verHoja(numero)).proveedor).toEqual({
      razonSocial: 'Inversiones La Previa S.A.C.',
      ruc: '20131312955',
      direccion:
        'Av. América Sur 1234, Víctor Larco Herrera, Trujillo, La Libertad',
      cambioDespues: true,
    });
  });

  it('una hoja con los datos vigentes no avisa de cambios', async () => {
    await guardarLocal();
    const { numero } = await registrarHoja();

    expect((await verHoja(numero)).proveedor.cambioDespues).toBe(false);
  });

  it('una versión con hojas no se puede borrar', async () => {
    await guardarLocal();
    await registrarHoja();

    await expect(
      prisma.$executeRaw`DELETE FROM datos_del_local`,
    ).rejects.toThrow();
  });
});
