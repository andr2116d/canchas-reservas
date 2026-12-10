import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import {
  configurarElLocal,
  type ConfiguracionDelLocal,
} from '../../../src/comandos/configuracion-del-local';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { dentroDe } from '../../compartido/soporte/fechas-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { administradorSinDatos } from '../../compartido/soporte/sesiones-de-prueba';

const DIAS = [
  'LUNES',
  'MARTES',
  'MIERCOLES',
  'JUEVES',
  'VIERNES',
  'SABADO',
  'DOMINGO',
];
const cancha = (nombre: string, tipo: string) => ({
  nombre,
  tipo,
  tieneIluminacion: true,
  caracteristicas: [],
});

const CONFIGURACION: ConfiguracionDelLocal = {
  canchas: [cancha('Cancha 1', 'FUTBOL_5'), cancha('Cancha 2', 'FUTBOL_7')],
  tarifas: {
    FUTBOL_5: {
      precioDia: '60',
      precioNoche: '80',
      duracionDelTurno: '1',
      ofreceTurnoCorto: false,
    },
    FUTBOL_7: {
      precioDia: '80',
      precioNoche: '100',
      duracionDelTurno: '1',
      ofreceTurnoCorto: false,
    },
  },
  horario: {
    inicioDeLaNoche: '18:00',
    dias: DIAS.map((dia) => ({
      dia,
      abierto: true,
      abre: '08:00',
      cierra: '23:00',
    })),
  },
  cancelacion: {
    rangos: [
      { desdeHoras: '24', porcentaje: '100', ofreceCredito: true },
      { desdeHoras: '0', porcentaje: '0', ofreceCredito: false },
    ],
  },
  adelanto: { porcentaje: '50' },
  plazoDePago: { minutos: '15' },
};

describe('Configurar el local desde la línea de comandos', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    await administradorSinDatos(app);
  });
  afterEach(() => app.close());

  const turnosDeManana = async () =>
    (
      await request(app.getHttpServer())
        .get(`/api/disponibilidad?fecha=${dentroDe(1)}`)
        .expect(200)
    ).body;

  it('deja las canchas, las tarifas, el horario y las reglas a nombre de administración', async () => {
    const hechos = await configurarElLocal(
      app,
      'jefa@laprevia.pe',
      CONFIGURACION,
    );

    const mapa = JSON.stringify(await turnosDeManana());
    expect(mapa).toContain('Cancha 1');
    expect(mapa).toContain('Cancha 2');
    const jefa = await prisma.usuario.findFirstOrThrow({
      where: { rol: 'ADMINISTRADOR' },
    });
    const horario = await prisma.horarioDeAtencion.findFirstOrThrow();
    expect(horario.guardadoPorId).toBe(jefa.id);
    expect(await prisma.tarifaDeCancha.count()).toBe(2);
    expect(await prisma.reglaDeCancelacion.count()).toBe(1);
    expect(await prisma.adelantoMinimo.count()).toBe(1);
    // 15 minutos es el plazo por defecto: ya rige, no hace falta otra versión.
    expect(hechos).toContain('Plazo para pagar: ya estaba así.');
    expect(await prisma.plazoDePago.count()).toBe(0);
  });

  it('pone el plazo de la configuración sobre el que guardó administración', async () => {
    await configurarElLocal(app, 'jefa@laprevia.pe', {
      ...CONFIGURACION,
      plazoDePago: { minutos: '40' },
    });

    const hechos = await configurarElLocal(
      app,
      'jefa@laprevia.pe',
      CONFIGURACION,
    );

    expect(hechos).toContain('Plazo para pagar: guardada.');
    const ultimo = await prisma.plazoDePago.findFirstOrThrow({
      orderBy: { id: 'desc' },
    });
    expect(ultimo.minutos).toBe(15);
  });

  it('correrlo otra vez no duplica canchas ni versiones', async () => {
    await configurarElLocal(app, 'jefa@laprevia.pe', CONFIGURACION);

    const segunda = await configurarElLocal(
      app,
      'jefa@laprevia.pe',
      CONFIGURACION,
    );

    expect(segunda).toContain('Canchas: ya existían todas.');
    expect(await prisma.cancha.count()).toBe(2);
    expect(await prisma.tarifaDeCancha.count()).toBe(2);
    expect(await prisma.horarioDeAtencion.count()).toBe(1);
  });

  it('exige una cuenta de administración', async () => {
    await expect(
      configurarElLocal(app, 'nadie@laprevia.pe', CONFIGURACION),
    ).rejects.toThrow('No hay una cuenta de administración con ese correo.');
    expect(await prisma.cancha.count()).toBe(0);
  });
});
