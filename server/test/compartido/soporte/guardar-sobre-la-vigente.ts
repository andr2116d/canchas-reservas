import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

type Consultada = {
  vigente?: { version?: number } | null;
  version?: number;
  tarifas?: { tipo: string; vigente?: { version?: number } }[];
};

const TARIFA = /^\/api\/tarifas\/([A-Z_0-9]+)$/;

/** Dónde se consulta la regla que se guarda en `ruta`: la tarifa de un tipo, con todas. */
export const rutaDeConsulta = (ruta: string) =>
  TARIFA.test(ruta) ? '/api/tarifas' : ruta;

/** La versión vigente que trae la consulta de la regla; vacía si no hay ninguna guardada. */
export function versionVigente(ruta: string, consultada: Consultada) {
  const tipo = TARIFA.exec(ruta)?.[1];
  if (tipo)
    return (
      consultada.tarifas?.find((t) => t.tipo === tipo)?.vigente?.version ?? null
    );
  return (consultada.vigente ?? consultada).version ?? null;
}

/**
 * Guarda una regla del local como lo hace su pantalla: lee la versión que rige y la manda como
 * `versionLeida`. Sirve para todas las reglas con versiones: tarifas, horario, cancelación,
 * adelanto, plazo, ventana de check-in, tope de turnos y datos del local.
 */
export async function guardarSobreLaVigente(
  app: NestExpressApplication,
  cookie: string,
  ruta: string,
  cuerpo: object,
) {
  const { body } = await request(app.getHttpServer())
    .get(rutaDeConsulta(ruta))
    .set('Cookie', cookie)
    .expect(200);
  return request(app.getHttpServer())
    .put(ruta)
    .set('Cookie', cookie)
    .send({
      ...cuerpo,
      versionLeida: versionVigente(ruta, body as Consultada),
    });
}

/** Las rutas de las reglas que se guardan sobre la versión leída. */
const CON_VERSIONES = [
  TARIFA,
  /^\/api\/plazo-de-pago$/,
  /^\/api\/adelanto$/,
  /^\/api\/ventana-de-llegada$/,
  /^\/api\/tope-de-turnos$/,
  /^\/api\/cancelacion\/regla$/,
  /^\/api\/horario$/,
  /^\/api\/datos-del-local$/,
];

export const tieneVersiones = (ruta: string) =>
  CON_VERSIONES.some((patron) => patron.test(ruta));

/**
 * Prepara datos como administración: envía el pedido y falla si no responde bien. Una regla con
 * versiones se guarda sobre la vigente, como su pantalla.
 */
export async function guardarComo(
  app: NestExpressApplication,
  cookie: string,
  [metodo, ruta, cuerpo]: ['post' | 'put', string, object],
) {
  const respuesta =
    metodo === 'put' && tieneVersiones(ruta)
      ? await guardarSobreLaVigente(app, cookie, ruta, cuerpo)
      : await request(app.getHttpServer())
          [metodo](ruta)
          .set('Cookie', cookie)
          .send(cuerpo);
  if (respuesta.status >= 300)
    throw new Error(`${ruta} respondió ${respuesta.status}`);
  return respuesta;
}
