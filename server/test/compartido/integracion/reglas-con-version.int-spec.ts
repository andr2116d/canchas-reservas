import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../soporte/crear-app-de-prueba';
import { limpiarTablas } from '../soporte/limpiar-tablas';
import { unosDatosDelLocal } from '../../datos-del-local/fabricas/datos-del-local-validos';
import { sesionDeAdministrador } from '../soporte/sesiones-de-prueba';

/** Una regla del local que se guarda sobre la versión leída, con valores distintos para probarla. */
interface ReglaConVersion {
  nombre: string;
  ruta: string;
  /** Cuerpos válidos y distintos entre sí, ninguno igual al valor por defecto. */
  valores: object[];
  versiones: (prisma: PrismaService) => Promise<number>;
}

const SIETE_DIAS = [
  'LUNES',
  'MARTES',
  'MIERCOLES',
  'JUEVES',
  'VIERNES',
  'SABADO',
  'DOMINGO',
];

const REGLAS: ReglaConVersion[] = [
  {
    nombre: 'los datos del local',
    ruta: '/api/datos-del-local',
    valores: [1, 2, 3, 4, 5, 6, 7, 8].map((n) =>
      unosDatosDelLocal({ fijo: `04412345${n}` }),
    ),
    versiones: (prisma) => prisma.datosDelLocal.count(),
  },
  {
    nombre: 'el horario',
    ruta: '/api/horario',
    valores: [
      '20:00',
      '20:30',
      '21:00',
      '21:30',
      '22:00',
      '22:30',
      '23:00',
      '23:30',
    ].map((cierra) => ({
      inicioDeLaNoche: '18:00',
      dias: SIETE_DIAS.map((dia) => ({
        dia,
        abierto: true,
        abre: '08:00',
        cierra,
      })),
    })),
    versiones: (prisma) => prisma.horarioDeAtencion.count(),
  },
  {
    nombre: 'la regla de cancelación',
    ruta: '/api/cancelacion/regla',
    valores: [100, 90, 80, 70, 60, 50, 40, 30].map((porcentaje) => ({
      rangos: [
        {
          desdeHoras: '24',
          porcentaje: String(porcentaje),
          ofreceCredito: false,
        },
        { desdeHoras: '0', porcentaje: '0', ofreceCredito: false },
      ],
    })),
    versiones: (prisma) => prisma.reglaDeCancelacion.count(),
  },
  {
    nombre: 'la tarifa de fútbol 7',
    ruta: '/api/tarifas/FUTBOL_7',
    valores: ['50', '55', '60', '65', '70', '75', '80', '85'].map(
      (precioDia) => ({
        precioDia,
        precioNoche: '100',
        duracionDelTurno: '1',
        ofreceTurnoCorto: false,
      }),
    ),
    versiones: (prisma) => prisma.tarifaDeCancha.count(),
  },
  {
    nombre: 'el plazo para pagar',
    ruta: '/api/plazo-de-pago',
    valores: ['20', '25', '30', '35', '40', '45', '50', '55'].map(
      (minutos) => ({ minutos }),
    ),
    versiones: (prisma) => prisma.plazoDePago.count(),
  },
  {
    nombre: 'el adelanto mínimo',
    ruta: '/api/adelanto',
    valores: ['20', '25', '30', '35', '40', '45', '55', '60'].map(
      (porcentaje) => ({ porcentaje }),
    ),
    versiones: (prisma) => prisma.adelantoMinimo.count(),
  },
  {
    nombre: 'la ventana de check-in',
    ruta: '/api/ventana-de-llegada',
    valores: [10, 20, 40, 50, 60, 70, 80, 90].map((minutosAntes) => ({
      minutosAntes,
      minutosDespues: 15,
    })),
    versiones: (prisma) => prisma.ventanaDeLlegada.count(),
  },
];

describe.each(REGLAS)('Guardar $nombre a la vez', (regla) => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let administrador: string;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    administrador = await sesionDeAdministrador(app);
  });
  afterEach(() => app.close());

  const definir = (cuerpo: object, version: object = { versionLeida: null }) =>
    request(app.getHttpServer())
      .put(regla.ruta)
      .set('Cookie', administrador)
      .send({ ...cuerpo, ...version });

  it('diez guardados iguales a la vez dejan una sola versión y todos responden bien', async () => {
    const respuestas = await Promise.all(
      Array.from({ length: 10 }, () => definir(regla.valores[0])),
    );

    expect(respuestas.map(({ status }) => status)).toEqual(
      Array.from({ length: 10 }, () => 200),
    );
    expect(respuestas.filter(({ body }) => body.cambio)).toHaveLength(1);
    expect(await regla.versiones(prisma)).toBe(1);
  });

  it('dos valores distintos sobre la misma versión: uno se guarda y el otro recibe el vigente', async () => {
    const [a, b] = await Promise.all([
      definir(regla.valores[0]),
      definir(regla.valores[1]),
    ]);

    expect([a.status, b.status].sort((x, y) => x - y)).toEqual([200, 409]);
    const ganador = a.status === 200 ? a : b;
    const perdedor = a.status === 409 ? a : b;
    expect(perdedor.body.datos.version).toBe(ganador.body.vigente.version);
    expect(await regla.versiones(prisma)).toBe(1);
  });

  it('muchos valores distintos a la vez: exactamente uno gana y nada responde 500', async () => {
    const respuestas = await Promise.all(
      regla.valores.map((valor) => definir(valor)),
    );

    expect(respuestas.every(({ status }) => [200, 409].includes(status))).toBe(
      true,
    );
    expect(respuestas.filter(({ status }) => status === 200)).toHaveLength(1);
    expect(await regla.versiones(prisma)).toBe(1);
  });

  it('quien perdió vuelve a guardar sobre la versión que recibió y se guarda', async () => {
    await definir(regla.valores[0]).expect(200);
    const { body } = await definir(regla.valores[1]).expect(409);

    await definir(regla.valores[1], {
      versionLeida: body.datos.version,
    }).expect(200);

    expect(await regla.versiones(prisma)).toBe(2);
  });

  it.each([
    ['omitida', {}],
    ['en texto', { versionLeida: 'uno' }],
    ['negativa', { versionLeida: -1 }],
    ['cero', { versionLeida: 0 }],
    ['con decimales', { versionLeida: 1.5 }],
    ['mayor que un id de la base', { versionLeida: 2_147_483_648 }],
    ['un número demasiado grande', { versionLeida: 1e308 }],
  ])('una versión %s responde 400, nunca 500', async (_caso, version) => {
    const { body } = await definir(regla.valores[0], version).expect(400);

    expect(body.errores.versionLeida).toBe(
      'La versión que se editó no es válida. Recarga la página.',
    );
    expect(await regla.versiones(prisma)).toBe(0);
  });

  it('una versión leída que no existe responde 409, sin guardar nada', async () => {
    const { body } = await definir(regla.valores[0], {
      versionLeida: 999_999,
    }).expect(409);

    expect(body.datos.version).toBeNull();
    expect(await regla.versiones(prisma)).toBe(0);
  });
});
