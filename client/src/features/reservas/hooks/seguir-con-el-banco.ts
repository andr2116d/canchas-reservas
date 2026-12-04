import { autenticarPago, dejarAutenticacion, type RespuestaDelPago, type VistaDelPago } from "../servicios/pago.api";
import { verificarConElBanco } from "../servicios/verificacion-del-banco";
import { aCentimos } from "../utilidades/parte-del-pago";

interface CobroPorVerificar {
  codigo: string;
  vista: VistaDelPago;
  token: string;
  dispositivo?: string;
  monto: string;
  /** Se llama al abrir la verificación, para decir que se espera al banco. */
  alVerificar: () => void;
}

/**
 * Si el banco pide verificar la tarjeta, abre la verificación y vuelve a pedir el cobro con lo que
 * respondió; si no se verifica, deja el cobro (sin cobrar) y da el motivo. Si no, deja la respuesta.
 */
export async function seguirConElBanco(respuesta: RespuestaDelPago, cobro: CobroPorVerificar): Promise<RespuestaDelPago> {
  const { codigo, vista, token, dispositivo } = cobro;
  if (respuesta.tipo !== "resuelto" || !respuesta.resultado.pideAutenticacion || !vista.credenciales) return respuesta;
  cobro.alVerificar();
  const verificacion = await verificarConElBanco(vista.credenciales.llavePublica, { token, centimos: aCentimos(cobro.monto), correo: vista.correo });
  if (verificacion.tipo === "verificada") return autenticarPago(codigo, { token, dispositivo, autenticacion: verificacion.autenticacion });
  const dejada = await dejarAutenticacion(codigo);
  if (dejada.tipo === "error") return dejada;
  return { tipo: "resuelto", resultado: { ...dejada.resultado, mensaje: verificacion.mensaje } };
}
