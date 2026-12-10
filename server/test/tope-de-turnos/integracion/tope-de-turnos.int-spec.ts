import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeAdministrador } from '../../compartido/soporte/sesiones-de-prueba';

describe('Tope de turnos seguidos por reserva', () => {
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
  const consultar = () =>
    api().get('/api/tope-de-turnos').set('Cookie', administrador).expect(200);
  const definir = (turnos: string, versionLeida: number | null = null) =>
    api()
      .put('/api/tope-de-turnos')
      .set('Cookie', administrador)
      .send({ turnos, versionLeida });

  it('sin tope guardado rigen 4 turnos, sin versión ni autor', async () => {
    expect((await consultar()).body).toEqual({
      turnos: 4,
      version: null,
      guardadaEn: null,
      guardadaPor: null,
    });
  });

  it('administración define el tope y queda una versión con quién y cuándo', async () => {
    const { body } = await definir('3').expect(200);

    expect(body).toMatchObject({
      cambio: true,
      vigente: { turnos: 3, guardadaPor: 'Valeria León Paredes' },
    });
    expect(typeof body.vigente.version).toBe('number');
    expect((await consultar()).body).toEqual(body.vigente);
  });

  it('cada cambio sobre la versión vigente crea otra versión y conserva las anteriores', async () => {
    const primera = (await definir('3').expect(200)).body.vigente.version;
    const segunda = (await definir('6', primera).expect(200)).body.vigente;

    expect(segunda.turnos).toBe(6);
    expect(segunda.version).toBeGreaterThan(primera);
    const guardadas = await prisma.topeDeTurnos.findMany({
      orderBy: { id: 'asc' },
    });
    expect(guardadas.map(({ turnos }) => turnos)).toEqual([3, 6]);
  });

  it('guardar el mismo tope no crea otra versión, ni siquiera el de por defecto', async () => {
    await definir('4').expect(200);
    const version = (await definir('5').expect(200)).body.vigente.version;

    const repetido = await definir('5', version).expect(200);

    expect(repetido.body.cambio).toBe(false);
    expect(await prisma.topeDeTurnos.count()).toBe(1);
  });

  it('si otra persona lo cambió mientras se editaba, responde 409 con el tope vigente y no guarda', async () => {
    const vigente = (await definir('2').expect(200)).body.vigente.version;

    const { body } = await definir('8').expect(409);

    expect(body).toMatchObject({
      mensaje:
        'El tope cambió mientras se editaba: ahora es de 2 turnos. Revísalo y guarda otra vez.',
      errores: {
        turnos:
          'El tope cambió mientras se editaba: ahora es de 2 turnos. Revísalo y guarda otra vez.',
      },
      datos: { turnos: 2, version: vigente },
    });
    expect(await prisma.topeDeTurnos.count()).toBe(1);
  });

  it('cada cambio entra al historial con quién, los turnos de antes y después, y no es importante', async () => {
    const version = (await definir('6').expect(200)).body.vigente.version;
    await definir('1', version).expect(200);

    const { body } = await api()
      .get('/api/historial')
      .query({ categoria: 'TOPE_DE_TURNOS' })
      .set('Cookie', administrador)
      .expect(200);

    expect(body.registros).toMatchObject([
      {
        accion: 'EDICION',
        sujeto: 'Turnos seguidos por reserva',
        importante: false,
        detalle: [
          { campo: 'Turnos seguidos', antes: '6 turnos', despues: '1 turno' },
        ],
      },
      {
        accion: 'ALTA',
        detalle: [
          { campo: 'Turnos seguidos', antes: null, despues: '6 turnos' },
        ],
      },
    ]);
    expect(body.registros[0].autor.nombre).toBe('Valeria León Paredes');
  });

  it('un tope fuera de rango no se guarda y dice por qué', async () => {
    for (const turnos of ['0', '25', '2.5', '04', 'cuatro', ' ']) {
      const { body } = await definir(turnos).expect(400);
      expect(body.errores.turnos).toBeDefined();
    }
    expect(await prisma.topeDeTurnos.count()).toBe(0);
  });

  it('el tope vigente perdura aunque el servidor se reinicie', async () => {
    await definir('7').expect(200);
    await app.close();

    ({ app, prisma } = await crearAppDePrueba());

    expect((await consultar()).body.turnos).toBe(7);
  });

  it('la página pública del local dice el tope vigente sin quién lo guardó', async () => {
    expect(
      (await api().get('/api/club').expect(200)).body.turnosPorReserva,
    ).toBe(4);

    await definir('6').expect(200);

    const { body } = await api().get('/api/club').expect(200);
    expect(body.turnosPorReserva).toBe(6);
    expect(JSON.stringify(body)).not.toContain('Valeria');
  });
});
