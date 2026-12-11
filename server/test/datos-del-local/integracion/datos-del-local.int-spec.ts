import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeAdministrador } from '../../compartido/soporte/sesiones-de-prueba';
import { unosDatosDelLocal } from '../fabricas/datos-del-local-validos';

describe('Datos del local', () => {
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
  const definir = (
    datos: object = unosDatosDelLocal(),
    versionLeida: number | null = null,
  ) =>
    api()
      .put('/api/datos-del-local')
      .set('Cookie', administrador)
      .send({ ...datos, versionLeida });
  const versionVigente = async () =>
    (await consultar().expect(200)).body.vigente?.version as number;
  const consultar = () =>
    api().get('/api/datos-del-local').set('Cookie', administrador);

  it('sin datos guardados no hay vigentes', async () => {
    expect((await consultar().expect(200)).body).toEqual({ vigente: null });
  });

  it('el administrador guarda los datos y quedan vigentes con quién los guardó', async () => {
    const { body } = await definir().expect(200);

    expect(body.cambio).toBe(true);
    expect(body.vigente).toMatchObject({
      razonSocial: 'Inversiones La Previa S.A.C.',
      ruc: '20131312955',
      direccion: 'Av. América Sur 1234',
      distrito: 'VICTOR_LARCO_HERRERA',
      celular: '987654321',
      fijo: null,
      correo: 'contacto@laprevia.pe',
      horarioDeOficina: {
        dias: ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES'],
        abre: '08:00',
        cierra: '16:00',
      },
      guardadaPor: 'Valeria León Paredes',
    });
    expect((await consultar().expect(200)).body.vigente.ruc).toBe(
      '20131312955',
    );
  });

  it('guardar los mismos datos no crea otra versión; un cambio sí', async () => {
    await definir().expect(200);

    expect((await definir().expect(200)).body.cambio).toBe(false);
    await definir(
      unosDatosDelLocal({ fijo: '044123456' }),
      await versionVigente(),
    ).expect(200);

    expect(await prisma.datosDelLocal.count()).toBe(2);
  });

  it('cada dato queda cifrado en la base y atado a su columna', async () => {
    await definir().expect(200);

    const [fila] = await prisma.$queryRaw<
      Record<string, string>[]
    >`SELECT * FROM datos_del_local`;
    const cifrados = [
      fila.razon_social_cifrada,
      fila.ruc_cifrado,
      fila.direccion_cifrada,
      fila.celular_cifrado,
      fila.correo_cifrado,
    ];
    for (const valor of cifrados) expect(valor.startsWith('v2:')).toBe(true);
    const enLaBase = JSON.stringify(fila);
    for (const claro of [
      '20131312955',
      'Previa',
      'América',
      '987654321',
      'contacto@',
    ]) {
      expect(enLaBase).not.toContain(claro);
    }
  });

  it('un valor cifrado movido a otra columna no se descifra y la respuesta no da detalles', async () => {
    await definir().expect(200);
    const [fila] = await prisma.$queryRaw<
      Record<string, string | number>[]
    >`SELECT * FROM datos_del_local`;
    await prisma.$executeRaw`
      INSERT INTO datos_del_local (razon_social_cifrada, ruc_cifrado, direccion_cifrada, distrito, celular_cifrado, correo_cifrado, campos_cambiados, guardado_por_id)
      VALUES (${fila.ruc_cifrado}, ${fila.razon_social_cifrada}, ${fila.direccion_cifrada}, 'victor_larco_herrera', ${fila.celular_cifrado}, ${fila.correo_cifrado}, '{ruc}', ${fila.guardado_por_id})`;

    const { body } = await consultar().expect(500);

    expect(JSON.stringify(body)).not.toMatch(/cifr|decipher|auth|stack/i);
  });

  it('la base no deja editar ni borrar una versión', async () => {
    await definir().expect(200);

    await expect(
      prisma.$executeRaw`UPDATE datos_del_local SET distrito = 'moche'`,
    ).rejects.toThrow(/no se editan ni se borran/);
    await expect(
      prisma.$executeRaw`DELETE FROM datos_del_local`,
    ).rejects.toThrow(/no se editan ni se borran/);
  });

  it('la base no acepta datos sin cifrar ni una versión sin teléfono', async () => {
    const admin = await prisma.usuario.findFirstOrThrow({
      where: { rol: 'ADMINISTRADOR' },
    });
    const cifrado = 'v2:a:b:c';

    await expect(
      prisma.datosDelLocal.create({
        data: {
          razonSocialCifrada: 'La Previa S.A.C.',
          rucCifrado: cifrado,
          direccionCifrada: cifrado,
          distrito: 'TRUJILLO',
          celularCifrado: cifrado,
          correoCifrado: cifrado,
          camposCambiados: [],
          guardadoPorId: admin.id,
        },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.datosDelLocal.create({
        data: {
          razonSocialCifrada: cifrado,
          rucCifrado: cifrado,
          direccionCifrada: cifrado,
          distrito: 'TRUJILLO',
          correoCifrado: cifrado,
          camposCambiados: [],
          guardadoPorId: admin.id,
        },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.datosDelLocal.create({
        data: {
          razonSocialCifrada: cifrado,
          rucCifrado: cifrado,
          direccionCifrada: cifrado,
          distrito: 'TRUJILLO',
          celularCifrado: cifrado,
          correoCifrado: cifrado,
          camposCambiados: ['clave'],
          guardadoPorId: admin.id,
        },
      }),
    ).rejects.toThrow();
  });

  it('rechaza datos inválidos campo por campo sin guardar nada', async () => {
    const { body } = await definir(
      unosDatosDelLocal({
        ruc: '20131312954',
        distrito: 'MIRAFLORES',
        celular: '',
        fijo: '944123456',
      }),
    ).expect(400);

    expect(body.errores).toEqual({
      ruc: 'El RUC no es válido: revisa sus dígitos.',
      distrito: 'Elige un distrito de la provincia de Trujillo.',
      fijo: 'El teléfono fijo empieza con el código de ciudad: 0.',
    });
    expect(await prisma.datosDelLocal.count()).toBe(0);
  });

  it('pide al menos un teléfono', async () => {
    const { body } = await definir(
      unosDatosDelLocal({ celular: '', fijo: '' }),
    ).expect(400);

    expect(body.errores).toEqual({
      celular: 'Ingresa al menos un teléfono: celular o fijo.',
    });
  });

  it('cada versión entra al historial como importante, con los campos que cambiaron y sin sus valores', async () => {
    await definir().expect(200);
    await definir(
      unosDatosDelLocal({ ruc: '10467793549', fijo: '044123456' }),
      await versionVigente(),
    ).expect(200);

    const { body } = await api()
      .get('/api/historial')
      .query({ categoria: 'DATOS_DEL_LOCAL', orden: 'ANTIGUOS' })
      .set('Cookie', administrador)
      .expect(200);

    expect(body.registros.map((r: { accion: string }) => r.accion)).toEqual([
      'ALTA',
      'EDICION',
    ]);
    expect(body.registros[1]).toMatchObject({
      sujeto: 'Datos del local',
      importante: true,
      detalle: [
        { campo: 'RUC', antes: null, despues: 'Actualizado' },
        { campo: 'Teléfono fijo', antes: null, despues: 'Actualizado' },
      ],
    });
    expect(JSON.stringify(body)).not.toContain('10467793549');
  });

  it('el horario de oficina se guarda en minutos y un cambio entra al historial', async () => {
    await definir().expect(200);
    await definir(
      unosDatosDelLocal({
        horarioDeOficina: {
          dias: ['LUNES', 'SABADO'],
          abre: '09:30',
          cierra: '13:00',
        },
      }),
      await versionVigente(),
    ).expect(200);

    const [fila] = await prisma.$queryRaw<
      { dias: string[]; abre: number; cierra: number }[]
    >`
      SELECT dias_de_oficina::text[] AS dias, minuto_de_apertura_de_oficina AS abre, minuto_de_cierre_de_oficina AS cierra
      FROM datos_del_local ORDER BY id DESC LIMIT 1`;
    expect(fila).toEqual({ dias: ['lunes', 'sabado'], abre: 570, cierra: 780 });
    const { body } = await api()
      .get('/api/historial')
      .query({ categoria: 'DATOS_DEL_LOCAL' })
      .set('Cookie', administrador)
      .expect(200);
    expect(body.registros[0].detalle).toEqual([
      { campo: 'Horario de oficina', antes: null, despues: 'Actualizado' },
    ]);
  });

  it('la base no acepta un horario de oficina sin días o con el cierre antes de la apertura', async () => {
    await definir().expect(200);
    const [fila] = await prisma.$queryRaw<
      Record<string, unknown>[]
    >`SELECT * FROM datos_del_local`;
    const insertar = (dias: string, abre: number, cierra: number) =>
      prisma.$executeRawUnsafe(
        `INSERT INTO datos_del_local (razon_social_cifrada, ruc_cifrado, direccion_cifrada, distrito, celular_cifrado, correo_cifrado, campos_cambiados, guardado_por_id, dias_de_oficina, minuto_de_apertura_de_oficina, minuto_de_cierre_de_oficina)
       VALUES ($1, $2, $3, 'trujillo', $4, $5, '{}', $6, $7::dia_de_la_semana[], $8, $9)`,
        fila.razon_social_cifrada,
        fila.ruc_cifrado,
        fila.direccion_cifrada,
        fila.celular_cifrado,
        fila.correo_cifrado,
        fila.guardado_por_id,
        dias,
        abre,
        cierra,
      );

    await expect(insertar('{}', 480, 960)).rejects.toThrow();
    await expect(insertar('{lunes}', 960, 480)).rejects.toThrow();
  });

  it('la respuesta no expone los valores cifrados', async () => {
    const { body } = await definir().expect(200);

    expect(JSON.stringify(body)).not.toMatch(/cifrad|v2:/);
  });
});
