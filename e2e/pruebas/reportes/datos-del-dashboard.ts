import { randomInt } from "node:crypto";
import { expect, type APIRequestContext } from "@playwright/test";
import { enLaBase } from "../../soporte/base-de-pruebas";
import { fechaDeLima } from "../../soporte/local-de-prueba";
import { guardarRegla } from "../../soporte/reglas-de-prueba";
import { conDetallePorTurno } from "../../soporte/cancelacion-en-la-base";

const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const codigoNuevo = () => Array.from({ length: 6 }, () => LETRAS[randomInt(LETRAS.length)]).join("");

const turnos = [
  ["pendiente", "pendiente_de_pago", 0],
  ["validacion", "pendiente_de_validacion", 0],
  ["confirmada", "confirmada", 0],
  ["enJuego", "en_juego", 0],
  ["finalizada", "finalizada", 0],
  ["ausente", "ausente", 0],
  ["cliente", "cancelada", 0],
  ["local", "cancelada", 0],
  ["expirada", "expirada", 0],
  ["otroDia", "confirmada", 1],
] as const;

export async function prepararDashboard(admin: APIRequestContext, recepcionistaId: number, jugadorId: number) {
  const regla = await guardarRegla(admin, "/api/cancelacion/regla", { rangos: [{ desdeHoras: "0", porcentaje: "100", ofreceCredito: false }] });
  expect(regla.status(), await regla.text()).toBe(200);
  const cancha = await admin.post("/api/canchas", { data: { canchas: [{
    nombre: `Dashboard ${codigoNuevo()}`, tipo: "FUTBOL_5",
    tieneIluminacion: true, caracteristicas: [], nota: "",
  }] } });
  expect(cancha.status(), await cancha.text()).toBe(201);
  const [{ id: canchaId }] = await cancha.json() as { id: number }[];

  return enLaBase(async (db) => {
    const { rows: [reglaVigente] } = await db.query<{ id: number; autor_id: number }>(
      'SELECT id, guardada_por_id AS autor_id FROM regla_de_cancelacion ORDER BY id DESC LIMIT 1',
    );
    const reservas = new Map<(typeof turnos)[number][0], { id: number; codigo: string }>();
    for (const [indice, [clave, estado, dias]] of turnos.entries()) {
      const inicio = `${fechaDeLima(dias)}T${String(8 + indice).padStart(2, "0")}:00:00-05:00`;
      const { rows: [reserva] } = await db.query<{ id: number; codigo: string }>(
        // Una sola sentencia: la reserva y su turno se guardan juntos, como exige la base.
        `WITH nueva AS (
          INSERT INTO reserva (codigo, cancha_id, titular_id, creada_por_id, inicio, fin, estado, precio,
            porcentaje_de_adelanto, adelanto, regla_de_cancelacion_id, canal, vence_en, actualizado_en)
          VALUES ($1, $2, $3, $4, $5::timestamptz, $5::timestamptz + interval '1 hour',
            $6::estado_de_reserva, 60, 50, 30, $7, 'recepcion',
            CASE WHEN $6::estado_de_reserva = 'pendiente_de_pago' THEN now() + interval '2 days' END, now())
          RETURNING id, codigo, inicio, fin, precio, adelanto),
        turno AS (
          INSERT INTO turno_de_reserva (reserva_id, inicio, fin, precio, adelanto)
          SELECT id, inicio, fin, precio, adelanto FROM nueva)
        SELECT id, codigo FROM nueva`,
        [codigoNuevo(), canchaId, jugadorId, recepcionistaId, inicio, estado, reglaVigente.id],
      );
      reservas.set(clave, reserva);
    }
    const cancelada = reservas.get("cliente")!;
    const falla = reservas.get("local")!;
    await db.query(
      conDetallePorTurno(`INSERT INTO cancelacion_de_reserva (reserva_id, cancelada_en, cancelada_por_id, minutos_de_anticipacion,
        desde_horas, porcentaje, pagado, devolucion_en_dinero, devolucion_en_credito, retenido, motivo, descripcion)
      VALUES ($1, now(), $3, 0, 0, 100, 30, 30, 0, 0, 'a_pedido_del_cliente', NULL),
             ($2, now(), $3, 0, 0, 100, 30, 0, 30, 0, 'falla_del_local', 'La cancha no estaba disponible.')`),
      [cancelada.id, falla.id, reglaVigente.autor_id],
    );
    const hoy = `${fechaDeLima()}T12:00:00-05:00`;
    const ayer = `${fechaDeLima(-1)}T12:00:00-05:00`;
    await db.query(
      `INSERT INTO pago (reserva_id, concepto, monto, metodo, registrado_por_id, registrado_en)
      VALUES ($1, 'adelanto', 30, 'efectivo', $6, $7), ($1, 'saldo', 30, 'efectivo', $6, $7),
             ($2, 'adelanto', 30, 'efectivo', $6, $7), ($3, 'adelanto', 30, 'efectivo', $6, $7),
             ($4, 'material', 12.50, 'efectivo', $6, $7), ($5, 'adelanto', 30, 'efectivo', $6, $8),
             ($9, 'adelanto', 30, 'efectivo', $6, $7), ($4, 'adelanto', 30, 'efectivo', $6, $8)`,
      [reservas.get("confirmada")!.id, reservas.get("ausente")!.id, reservas.get("otroDia")!.id,
        reservas.get("finalizada")!.id, falla.id, recepcionistaId, hoy, ayer, cancelada.id],
    );
    await db.query(
      `INSERT INTO devolucion_entregada (reserva_id, monto, metodo, entregada_por_id, entregada_en)
        VALUES ($1, 10, 'efectivo', $2, $3)`,
      [cancelada.id, recepcionistaId, hoy],
    );
    await db.query(
      `INSERT INTO credito_habilitado (reserva_id, titular_id, monto, habilitado_por_id, habilitado_en)
        VALUES ($1, $2, 30, $3, $4)`,
      [falla.id, jugadorId, recepcionistaId, hoy],
    );
    return reservas;
  });
}
