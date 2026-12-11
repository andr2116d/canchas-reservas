import request from 'supertest';
import { RELOJ } from '../../../src/compartido/aplicacion/reloj.port';
import { SUNAT } from '../../../src/modulos/comprobantes/aplicacion/sunat.port';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import {
  sesionDeJugador,
  sesionDeRecepcionista,
} from '../../compartido/soporte/sesiones-de-prueba';
import { unosDatosDelLocal } from '../../datos-del-local/fabricas/datos-del-local-validos';
import { prepararElLocal } from '../../reservas/fabricas/local-listo';
import { SunatDePrueba } from '../dobles/comprobantes-en-memoria';

/** Prepara el local y las sesiones para emitir con SUNAT controlada en las pruebas. */
export async function recepcionConComprobantes(ahora: () => Date) {
  const sunat = new SunatDePrueba();
  const { app, prisma } = await crearAppDePrueba((modulo) =>
    modulo
      .overrideProvider(SUNAT)
      .useValue(sunat)
      .overrideProvider(RELOJ)
      .useValue({ ahora }),
  );
  await limpiarTablas(prisma);
  const local = await prepararElLocal(app);
  const admin = local.administrador;
  const canchaId = local.canchas[0].id;
  await request(app.getHttpServer())
    .put('/api/datos-del-local')
    .set('Cookie', admin)
    .send({ ...unosDatosDelLocal(), versionLeida: null })
    .expect(200);
  const recepcion = await sesionDeRecepcionista(app, admin);
  const jugador = await sesionDeJugador(app);
  const titularId = (
    await prisma.usuario.findFirstOrThrow({ where: { rol: 'JUGADOR' } })
  ).id;
  return { app, prisma, sunat, admin, recepcion, jugador, titularId, canchaId };
}
