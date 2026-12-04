import { aCentimos } from "../utilidades/parte-del-pago";
import type { DatosDeLaTarjeta } from "../utilidades/tarjeta";

const TOKENS = "https://secure.culqi.com/v2/tokens";
const SIN_CONEXION = "No pudimos conectar con el banco. Revisa tu conexión e inténtalo de nuevo.";
const SIN_VALIDAR = "No pudimos validar los datos con el banco. Revísalos e inténtalo de nuevo.";
const TOKEN = /^(tkn|ype)_(test|live)_[A-Za-z0-9]+$/;

export type ResultadoDelToken = { tipo: "token"; id: string } | { tipo: "error"; mensaje: string };

/**
 * Pide un token a Culqi desde el navegador con la llave pública. La tarjeta y el código de Yape
 * van directo a Culqi y nunca pasan por La Previa; tampoco se envían las cookies del sitio.
 */
async function pedirToken(ruta: string, llavePublica: string, cuerpo: Record<string, string>): Promise<ResultadoDelToken> {
  let respuesta: Response;
  try {
    respuesta = await fetch(ruta, {
      method: "POST",
      headers: { Authorization: `Bearer ${llavePublica}`, "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
      credentials: "omit",
    });
  } catch {
    return { tipo: "error", mensaje: SIN_CONEXION };
  }
  const leido = (await respuesta.json().catch(() => undefined)) as Record<string, unknown> | undefined;
  if (respuesta.ok && typeof leido?.id === "string" && TOKEN.test(leido.id)) return { tipo: "token", id: leido.id };
  const paraQuienPaga = typeof leido?.user_message === "string" && leido.user_message.trim();
  return { tipo: "error", mensaje: paraQuienPaga || SIN_VALIDAR };
}

/** El token de una tarjeta, con el correo de la cuenta. */
export function crearTokenDeTarjeta(llavePublica: string, tarjeta: DatosDeLaTarjeta & { correo: string }): Promise<ResultadoDelToken> {
  const [mes, anio] = tarjeta.vencimiento.split("/");
  return pedirToken(TOKENS, llavePublica, {
    card_number: tarjeta.numero.replace(/\D/g, ""),
    cvv: tarjeta.cvv,
    expiration_month: mes,
    expiration_year: `20${anio}`,
    email: tarjeta.correo,
  });
}

/** El token de Yape: el celular, el código de aprobación de la app y el monto exacto en céntimos. */
export function crearTokenDeYape(llavePublica: string, yape: { celular: string; codigo: string; monto: string }): Promise<ResultadoDelToken> {
  return pedirToken(`${TOKENS}/yape`, llavePublica, { number_phone: yape.celular, otp: yape.codigo, amount: String(aCentimos(yape.monto)) });
}
