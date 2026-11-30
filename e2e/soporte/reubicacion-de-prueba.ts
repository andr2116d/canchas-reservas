import { type APIRequestContext, expect } from "@playwright/test";
import { enLaBase } from "./base-de-pruebas";
import { fechaDeLima } from "./local-de-prueba";

/** Un día futuro: el turno aún no empieza, así la prueba no depende de la hora en que corre. */
export const FECHA = fechaDeLima(8);
export const MOTIVO = "Se rompió el arco de la cancha.";
export const ruta = (codigo: string) => `/api/recepcion/reservas/${codigo}/reubicacion`;

type Canchas = Record<"A" | "B" | "C" | "D" | "E" | "Apagada" | "Siete", number>;

const DATOS_DE_LAS_CANCHAS = [
  ["A", "FUTBOL_5", true],
  ["B", "FUTBOL_5", true],
  ["C", "FUTBOL_5", false],
  ["D", "FUTBOL_5", true],
  ["E", "FUTBOL_5", true],
  ["Apagada", "FUTBOL_5", true],
  ["Siete", "FUTBOL_7", true],
] as const;

/** Crea las canchas de la prueba que falten, por nombre, y desactiva la «Apagada». */
export async function prepararLasCanchas(admin: APIRequestContext): Promise<Canchas> {
  const existentes = (await (await admin.get("/api/canchas")).json()) as { id: number; nombre: string; estado: string }[];
  const nombre = (clave: string) => `Reubicar ${clave}`;
  const faltan = DATOS_DE_LAS_CANCHAS.filter(([clave]) => !existentes.some((c) => c.nombre === nombre(clave)));
  if (faltan.length > 0) {
    const creadas = await admin.post("/api/canchas", {
      data: { canchas: faltan.map(([clave, tipo, tieneIluminacion]) => ({ nombre: nombre(clave), tipo, tieneIluminacion, caracteristicas: [], nota: "" })) },
    });
    expect(creadas.status(), await creadas.text()).toBe(201);
  }
  const todas = (await (await admin.get("/api/canchas")).json()) as { id: number; nombre: string; estado: string }[];
  const ids = Object.fromEntries(DATOS_DE_LAS_CANCHAS.map(([clave]) => [clave, todas.find((c) => c.nombre === nombre(clave))!.id])) as Canchas;
  if (todas.find((c) => c.id === ids.Apagada)?.estado === "OPERATIVA") await admin.post(`/api/canchas/${ids.Apagada}/desactivacion`);
  return ids;
}

export const canchaDe = (codigo: string) =>
  enLaBase(async (db) => (await db.query<{ cancha_id: number }>("SELECT cancha_id FROM reserva WHERE codigo = $1", [codigo])).rows[0].cancha_id);

/** La reserva tal como está guardada: lo que no debe cambiar al reubicarla. */
export const filaDe = (codigo: string) =>
  enLaBase(async (db) =>
    (await db.query(
      "SELECT r.estado, r.inicio, r.fin, r.precio::text, r.adelanto::text, r.vence_en FROM reserva r WHERE r.codigo = $1", [codigo],
    )).rows[0],
  );

export const reubicacionesDe = (codigo: string) =>
  enLaBase(async (db) =>
    (await db.query(
      "SELECT x.cancha_anterior, x.cancha_nueva, x.motivo, x.reubicada_por_id FROM reubicacion_de_reserva x JOIN reserva r ON r.id = x.reserva_id WHERE r.codigo = $1 ORDER BY x.id", [codigo],
    )).rows,
  );

/** Deja la reserva en otro estado, sin pasar por la web. Una pendiente de pago vence en 15 minutos. */
export const ponerEstado = (codigo: string, estado: string) =>
  enLaBase((db) =>
    db.query(
      `UPDATE reserva SET estado = $2::text::estado_de_reserva,
        vence_en = CASE WHEN $2::text = 'pendiente_de_pago' THEN now() + interval '15 minutes' END WHERE codigo = $1`, [codigo, estado],
    ),
  );

/** Un bloqueo de emergencia del día de la prueba, de `desde` a `hasta` (hora de Lima); devuelve su id. */
export const bloquear = (canchaId: number, desde: string, hasta: string) =>
  enLaBase(async (db) => {
    const admin = await db.query<{ id: number }>("SELECT id FROM usuario WHERE rol = 'administrador' ORDER BY id LIMIT 1");
    const { rows } = await db.query<{ id: number }>(
      "INSERT INTO bloqueo_de_cancha (cancha_id, tipo, motivo, inicio, fin, creado_por_id) VALUES ($1, 'emergencia', 'Se cortó la luz.', $2, $3, $4) RETURNING id",
      [canchaId, `${FECHA}T${desde}:00-05:00`, `${FECHA}T${hasta}:00-05:00`, admin.rows[0].id],
    );
    return rows[0].id;
  });

export const quitarBloqueos = (ids: number[]) => enLaBase((db) => db.query("DELETE FROM bloqueo_de_cancha WHERE id = ANY($1::int[])", [ids]));

/** Las demás canchas operativas de fútbol 7, para que ninguna sirva de alternativa. */
export const otrasDeFutbol7 = (propia: number) =>
  enLaBase(async (db) =>
    (await db.query<{ id: number }>("SELECT id FROM cancha WHERE tipo = 'futbol_7' AND estado = 'operativa' AND id <> $1", [propia])).rows.map(({ id }) => id),
  );

/** El estado de una cancha en el turno de esa hora, como lo ve cualquiera en el mapa. */
export async function estadoEnElMapa(peticion: APIRequestContext, desde: string, canchaId: number) {
  const mapa = await (await peticion.get(`/api/disponibilidad?fecha=${FECHA}`)).json();
  const turno = mapa.tipos.find((t: { tipo: string }) => t.tipo === "FUTBOL_5").turnos.find((t: { desde: string }) => t.desde === desde);
  return turno.canchas.find((c: { canchaId: number }) => c.canchaId === canchaId).estado as string;
}
