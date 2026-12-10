import { randomUUID } from "node:crypto";
import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { enLaBase } from "./base-de-pruebas";
import { fechaDeLima, prepararElLocal } from "./local-de-prueba";
import { altaPorRecepcion, limpiarReservaDeRecepcion, reservarPorRecepcion } from "./recepcion-de-prueba";
import { entrarComoRecepcion } from "./recepcionistas-de-prueba";
import { entrarComoAdministrador } from "./sesiones-de-prueba";
import { guardarRegla } from "./reglas-de-prueba";

export const MINUTO = 60_000;
export const ruta = (codigo: string) => `/recepcion/reservas/${codigo}/finalizacion`;
export const api = (codigo: string) => `/api${ruta(codigo)}`;
export const fila = (pagina: Page, codigo: string) => pagina.getByRole("list", { name: "Turnos del día" }).getByRole("listitem").filter({ hasText: codigo });
export const fechaEnLima = (instante: number) => new Date(instante - 5 * 60 * MINUTO).toISOString().slice(0, 10);

/** El local de las pruebas de la finalización: su cancha, administración, recepción y las reservas creadas. */
export interface LocalDeFinalizacion {
  recepcion: BrowserContext;
  administracion: BrowserContext;
  autor: Awaited<ReturnType<typeof entrarComoRecepcion>>;
  canchaId: number;
  creadas: string[];
}

export async function guardada(codigo: string) {
  return enLaBase(async (db) => {
    const { rows } = await db.query<{
      estado: string; fin: Date; fin_real: Date | null; finalizada_en: Date | null; finalizada_por_id: number | null;
    }>("SELECT estado, fin, fin_real, finalizada_en, finalizada_por_id FROM reserva WHERE codigo = $1", [codigo]);
    return rows[0];
  });
}

export async function confirmarEnPantalla(pagina: Page) {
  await pagina.getByRole("button", { name: "Confirmar finalización" }).click();
  await expect(pagina.getByRole("heading", { name: "Turno finalizado" })).toBeVisible();
}

function atajos(l: LocalDeFinalizacion) {
  return {
    cerrar: (codigo: string, data: object = {}) => l.recepcion.request.post(api(codigo), { data }),
    /** Una reserva movida a la hora que se pida, con su check-in y en el estado que se indique. */
    async prepararTurno({ fin = Date.now() + 20 * MINUTO, pagado = true, estado = "en_juego", titularId = undefined as number | undefined } = {}) {
      const id = titularId ?? (await altaPorRecepcion(l.recepcion.request)).cliente.id;
      const { codigo } = await reservarPorRecepcion(l.recepcion.request, { canchaId: l.canchaId, fecha: fechaDeLima(8), desde: "08:30" }, id, {
        monto: pagado ? "60.00" : "30.00", metodo: "EFECTIVO",
      });
      l.creadas.push(codigo);
      const inicio = fin - 60 * MINUTO;
      const checkIn = Math.min(inicio, Date.now());
      await enLaBase(async (db) => {
        await db.query("BEGIN");
        try {
          const { rows } = await db.query<{ id: number }>("SELECT id FROM reserva WHERE codigo = $1 FOR UPDATE", [codigo]);
          await db.query(
            `UPDATE reserva SET inicio = $2::timestamptz, fin = $3::timestamptz,
              check_in_en = $4::timestamptz, check_in_por_id = $5, estado = $6::text::estado_de_reserva,
              vence_en = CASE WHEN $6 = 'pendiente_de_pago' THEN now() + interval '15 minutes' END
              WHERE id = $1`,
            [rows[0].id, new Date(inicio).toISOString(), new Date(fin).toISOString(), new Date(checkIn).toISOString(), l.autor.id, estado],
          );
          await db.query(
            "UPDATE turno_de_reserva SET inicio = $2::timestamptz, fin = $3::timestamptz WHERE reserva_id = $1",
            [rows[0].id, new Date(inicio).toISOString(), new Date(fin).toISOString()],
          );
          await db.query("COMMIT");
        } catch (error) {
          await db.query("ROLLBACK");
          throw error;
        }
      });
      return { codigo, inicio, fin, checkIn };
    },
    /** Presta un material y, si se pide, registra su devolución perdida con la decisión del cliente. */
    async prestar(codigo: string, decisionDelCargo?: "ACEPTADO" | "RECHAZADO") {
      const creado = await l.administracion.request.post("/api/adicionales", {
        data: { nombre: `Material de cierre ${randomUUID().slice(0, 8)}`, precio: "30.00" },
      });
      expect(creado.status(), await creado.text()).toBe(201);
      const { id: adicionalId } = await creado.json();
      const url = `/api/recepcion/reservas/${codigo}/material`;
      expect((await l.recepcion.request.post(`${url}/entregas`, { data: { adicionalId, cantidadEntregada: 1 } })).status()).toBe(200);
      if (decisionDelCargo) {
        const data = { materiales: [{ adicionalId, devueltasEnBuenEstado: 0 }], decisionDelCargo };
        expect((await l.recepcion.request.post(`${url}/devolucion`, { data })).status()).toBe(201);
      }
    },
  };
}

/** Prepara el local una vez por archivo, limpia las reservas de cada prueba y devuelve los atajos. */
export function usarLocalDeFinalizacion() {
  const l = { creadas: [] as string[] } as LocalDeFinalizacion;
  test.beforeAll(async ({ browser }) => {
    await prepararElLocal(browser);
    l.administracion = await browser.newContext();
    await entrarComoAdministrador(await l.administracion.newPage());
    const cancha = await l.administracion.request.post("/api/canchas", {
      data: { canchas: [{ nombre: `Cierre ${randomUUID().slice(0, 8)}`, tipo: "FUTBOL_5", tieneIluminacion: true, caracteristicas: [], nota: "" }] },
    });
    expect(cancha.status(), await cancha.text()).toBe(201);
    l.canchaId = (await cancha.json())[0].id;
    const regla = await guardarRegla(l.administracion.request, "/api/cancelacion/regla", { rangos: [{ desdeHoras: "0", porcentaje: "100", ofreceCredito: false }] });
    expect(regla.status(), await regla.text()).toBe(200);
    l.recepcion = await browser.newContext();
    l.autor = await entrarComoRecepcion(await l.recepcion.newPage());
  });
  test.beforeEach(() => { l.creadas = []; });
  test.afterEach(async () => { for (const codigo of l.creadas) await limpiarReservaDeRecepcion(codigo); });
  test.afterAll(async () => { await l.recepcion?.close(); await l.administracion?.close(); });
  return { l, ...atajos(l) };
}
