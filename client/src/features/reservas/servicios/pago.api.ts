import { enviarJson } from "@/compartido/api/enviar-json";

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
}

export interface PedidoDePago {
  objetivo: ObjetivoDelPago;
  medio: MedioEnLinea;
  monto: string;
  token: string;
  aceptaCondiciones: boolean;
  versionDeCondiciones: string;
}

export interface ResultadoDelPago {
  codigo: string;
  estado: string;
  aprobado: boolean;
  mensaje: string | null;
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

/** Paga una parte. Un rechazo de la tarjeta llega como resultado, no como error. */
export async function pagarReserva(codigo: string, pedido: PedidoDePago): Promise<RespuestaDelPago> {
  const respuesta = await enviarJson<ResultadoDelPago>(ruta(codigo), "POST", pedido);
  if (respuesta.tipo === "aceptado") return { tipo: "resuelto", resultado: respuesta.cuerpo };
  if (respuesta.tipo === "sin-conexion") return { tipo: "error", mensaje: respuesta.mensaje, errores: {} };
  return { tipo: "error", mensaje: respuesta.mensaje, errores: respuesta.errores };
}
