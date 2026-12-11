import { type APIRequestContext, expect } from "@playwright/test";
import { fechaDeLima } from "./local-de-prueba";
import { guardarRegla } from "./reglas-de-prueba";
import { altaPorRecepcion, type CobroDePrueba, datosDeCliente, type EstadoParaCheckIn, moverParaCheckIn, reservarPorRecepcion } from "./recepcion-de-prueba";

/** Una ventana de llegada amplia, para que el turno de hoy tenga el check-in abierto. */
export const VENTANA_AMPLIA = { minutosAntes: 120, minutosDespues: 120 };

export async function aplicarVentana(administracion: APIRequestContext, data: { minutosAntes: number; minutosDespues: number }) {
  const respuesta = await guardarRegla(administracion, "/api/ventana-de-llegada", data);
  expect(respuesta.status(), await respuesta.text()).toBe(200);
}

/** Un turno de hoy que empieza cerca de la hora actual de Lima, dentro de la ventana amplia. */
export function turnoDeHoy() {
  const fecha = fechaDeLima();
  const texto = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Lima", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
  const [hora, minuto] = texto.split(":").map(Number);
  const horaDeInicio = Math.min(22, Math.max(0, Math.round((hora * 60 + minuto - 30) / 60)));
  const desde = `${String(horaDeInicio).padStart(2, "0")}:30`;
  return { fecha, desde, inicio: new Date(`${fecha}T${desde}:00-05:00`) };
}

/** El id de la cancha de fútbol 5 con ese nombre; la crea si aún no existe. */
export async function canchaDePrueba(administracion: APIRequestContext, nombre: string): Promise<number> {
  const canchas = (await (await administracion.get("/api/canchas")).json()) as { nombre: string; id: number }[];
  const existente = canchas.find((cancha) => cancha.nombre === nombre);
  if (existente) return existente.id;
  const creada = await administracion.post("/api/canchas", { data: { canchas: [{ nombre, tipo: "FUTBOL_5", tieneIluminacion: true, caracteristicas: [], nota: "" }] } });
  expect(creada.status(), await creada.text()).toBe(201);
  return ((await creada.json()) as { id: number }[])[0].id;
}

export interface ReservaParaCheckIn {
  cobro?: CobroDePrueba;
  /** Si se pasa a hoy, cerca de la hora actual; si no, queda en 8 días. */
  mover?: boolean;
  estado?: EstadoParaCheckIn;
  cliente?: ReturnType<typeof datosDeCliente>;
}

/** Recepción da de alta un cliente nuevo y le reserva un turno, que pasa a hoy para el check-in. */
export async function reservaParaCheckIn(recepcion: APIRequestContext, canchaId: number, { cobro, mover = true, estado = "confirmada", cliente = datosDeCliente() }: ReservaParaCheckIn = {}) {
  const { cliente: alta } = await altaPorRecepcion(recepcion, cliente);
  const { codigo } = await reservarPorRecepcion(recepcion, { canchaId, fecha: fechaDeLima(8), desde: "08:30" }, alta.id, cobro);
  const hoy = turnoDeHoy();
  if (mover) await moverParaCheckIn(codigo, hoy.inicio, estado);
  return { codigo, cliente, ...hoy };
}
