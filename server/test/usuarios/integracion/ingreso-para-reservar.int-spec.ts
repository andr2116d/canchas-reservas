import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import {
  CONFIGURACION,
  leerConfiguracion,
} from '../../../src/compartido/infraestructura/configuracion/configuracion';
import { RegistrarPersonalUseCase } from '../../../src/modulos/usuarios/aplicacion/registrar-personal.use-case';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { confirmarDatosDelPersonal } from '../../compartido/soporte/sesiones-de-prueba';
import { unJugadorValido } from '../fabricas/datos-registro-jugador';

const DOMINIO = 'empresa.test';
const JUGADOR = { correo: 'jugador@externo.test', contrasena: 'temporal2026' };

describe('Ingresar desde la ventana de reservar', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba((modulo) =>
      modulo
        .overrideProvider(CONFIGURACION)
        .useValue(
          leerConfiguracion({ ...process.env, DOMINIO_CORPORATIVO: DOMINIO }),
        ),
    ));
    await limpiarTablas(prisma);
  });
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());
  const ingresar = (datos: object) => api().post('/api/sesiones').send(datos);

  it('no abre sesión con una cuenta del personal y lo dice en el correo', async () => {
    const correo = `recepcion@${DOMINIO}`;
    await app
      .get(RegistrarPersonalUseCase)
      .ejecutar(
        {
          nombres: 'Rosa',
          apellidos: 'Quispe Paredes',
          correo,
          contrasena: JUGADOR.contrasena,
        },
        'RECEPCIONISTA',
      );
    await confirmarDatosDelPersonal(app);

    const respuesta = await ingresar({
      correo,
      contrasena: JUGADOR.contrasena,
      soloJugador: true,
    }).expect(403);

    expect(respuesta.body.errores).toEqual({
      correo:
        'Con una cuenta del personal no se reserva. Ingresa con una cuenta de jugador.',
    });
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    await ingresar({ correo, contrasena: JUGADOR.contrasena }).expect(200);
  });

  it('deja entrar al jugador y rechaza un valor que no es sí o no', async () => {
    await api()
      .post('/api/jugadores')
      .send(unJugadorValido(JUGADOR))
      .expect(201);

    await ingresar({ ...JUGADOR, soloJugador: true }).expect(200);
    await ingresar({ ...JUGADOR, soloJugador: 'si' }).expect(400);
  });
});
