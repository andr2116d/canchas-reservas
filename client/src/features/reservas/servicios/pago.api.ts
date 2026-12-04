import { enviarJson } from "@/compartido/api/enviar-json";
import type { AutenticacionDelBanco } from "./verificacion-del-banco";

export type ObjetivoDelPago = "ADELANTO" | "TOTAL";
export type MedioEnLinea = "TARJETA" | "YAPE";

/** Lo que falta pagar de una reserva propia y las condiciones para pagarla en línea. */
export interface VistaDelPago {
  codigo: string;
  estado: string;
  precio: string;
  adelanto: string;
  pagado: string;
  /** El crédito que se usa primero, sin pasar el adelanto. */
  credito: string;
  falta: Record<ObjetivoDelPago, string>;
  cobrosAprobados: number;
  maximoDeCobros: number;
  maximoConYape: string;
  venceEn: string | null;
  condiciones: { version: string; aceptarTerminos: boolean };
  /** En demostración no se cobra dinero: se simula la respuesta de la pasarela. */
  modo: "DEMOSTRACION" | "CULQI";
  /** Lo público de la pasarela para crear los tokens aquí; en demostración no hay. */
  credenciales: { llavePublica: string } | null;
  /** El correo de la cuenta, que piden los tokens. */
  correo: string;
  /** El tope de largo del correo de la pasarela; `null` si no tiene. */
  largoMaximoDelCorreo: number | null;
}

export interface PedidoDePago {
  objetivo: ObjetivoDelPago;
  medio: MedioEnLinea;
  monto: string;
  token: string;
  aceptaCondiciones: boolean;
  versionDeCondiciones: string;
  /** La huella del dispositivo para la verificación del banco. */
  dispositivo?: string;
  /** Otro correo solo para este pago. */
  correo?: string;
}

export interface ResultadoDelPago {
  codigo: string;
  estado: string;
  aprobado: boolean;
  mensaje: string | null;
  /** El banco pide verificar la tarjeta antes de cobrar. */
  pideAutenticacion: boolean;
}

export type RespuestaDelPago =
  | { tipo: "resuelto"; resultado: ResultadoDelPago }
  | { tipo: "error"; mensaje: string; errores: Record<string, string> };

const ruta = (codigo: string) => `/api/reservas/${encodeURIComponent(codigo)}/pago`;

/** Lo que falta pagar ahora; si ya no se puede pagar, por qué. */
export async function consultarPago(codigo: string): Promise<{ tipo: "vista"; vista: VistaDelPago } | { tipo: "error"; mensaje: string }> {
  const respuesta = await enviarJson<VistaDelPago>(ruta(codigo), "GET");
  if (respuesta.tipo === "aceptado") return { tipo: "vista", vista: respuesta.cuerpo };
  return { tipo: "error", mensaje: respuesta.mensaje };
}

function leerResultado(respuesta: Awaited<ReturnType<typeof enviarJson<ResultadoDelPago>>>): RespuestaDelPago {
  if (respuesta.tipo === "aceptado") return { tipo: "resuelto", resultado: respuesta.cuerpo };
  if (respuesta.tipo === "sin-conexion") return { tipo: "error", mensaje: respuesta.mensaje, errores: {} };
  return { tipo: "error", mensaje: respuesta.mensaje, errores: respuesta.errores };
}

/** Paga una parte. Un rechazo de la tarjeta llega como resultado, no como error. */
export async function pagarReserva(codigo: string, pedido: PedidoDePago): Promise<RespuestaDelPago> {
  return leerResultado(await enviarJson<ResultadoDelPago>(ruta(codigo), "POST", pedido));
}

/** Vuelve a pedir el cobro con tarjeta con lo que respondió el banco al verificarla. */
export async function autenticarPago(
  codigo: string,
  pedido: { token: string; dispositivo?: string; autenticacion: AutenticacionDelBanco; correo?: string },
): Promise<RespuestaDelPago> {
  return leerResultado(await enviarJson<ResultadoDelPago>(`${ruta(codigo)}/autenticacion`, "POST", pedido));
}

/** Deja la verificación del banco: el cobro queda rechazado sin cobrar nada. */
export async function dejarAutenticacion(codigo: string): Promise<RespuestaDelPago> {
  return leerResultado(await enviarJson<ResultadoDelPago>(`${ruta(codigo)}/autenticacion`, "DELETE"));
}
