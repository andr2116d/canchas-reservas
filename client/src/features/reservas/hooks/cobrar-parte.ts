import { crearTokenDeTarjeta, crearTokenDeYape } from "../servicios/culqi.api";
import type { MedioDeCheckout, ResultadoDeCheckout } from "../servicios/checkout-de-culqi";
import { type ObjetivoDelPago, pagarReserva, type RespuestaDelPago, type VistaDelPago } from "../servicios/pago.api";
import { huellaDelDispositivo } from "../servicios/verificacion-del-banco";
import type { ComprobanteDelPedido } from "../utilidades/comprobante-del-plan";
import type { ParteDelPlan } from "../utilidades/plan-de-pago";
import type { DatosDeLaTarjeta } from "../utilidades/tarjeta";
import type { DatosDeYape } from "../utilidades/yape";
import type { ResultadoDeLaParte } from "./cobrar-plan";
import { seguirConElBanco } from "./seguir-con-el-banco";

const NO_APROBADO = "El pago no se aprobó. Inténtalo otra vez.";

/** Los datos que se escribieron para cada medio; nunca salen hacia nuestro server. */
export interface DatosDeLosMedios {
  tarjeta: DatosDeLaTarjeta;
  yape: DatosDeYape;
}

/** Lo que comparte cada parte del plan al cobrarse. */
export interface ContextoDelCobro {
  codigo: string;
  vista: VistaDelPago;
  objetivo: ObjetivoDelPago;
  acepta: boolean;
  correo: string;
  otroCorreo: boolean;
  datos: DatosDeLosMedios;
  comprobante: ComprobanteDelPedido;
  /** En demostración, la respuesta que se simula; con Culqi no se usa. */
  tokenDeDemostracion: string;
  alVerificar: () => void;
  abrirFormulario?: (parte: { medio: MedioDeCheckout; monto: string }) => Promise<ResultadoDeCheckout>;
  sigueActivo?: () => boolean;
}

type Credencial = { tipo: "token"; token: string; dispositivo?: string } | { tipo: "error"; mensaje: string };

async function credencialDeCheckout(parte: { medio: MedioDeCheckout; monto: string }, contexto: ContextoDelCobro, llave: string): Promise<Credencial> {
  const resultado = await contexto.abrirFormulario?.(parte);
  if (resultado?.tipo === "token") return {
    tipo: "token", token: resultado.id,
    dispositivo: parte.medio === "TARJETA" ? await huellaDelDispositivo(llave) : undefined,
  };
  if (resultado?.tipo === "error") return resultado;
  const medio = parte.medio === "TARJETA" ? "tarjeta" : "Yape";
  return { tipo: "error", mensaje: `No se pagó la parte con ${medio}. Lo ya pagado queda: pulsa Pagar para lo que falta.` };
}

/** El identificador de la parte. El QR y la confirmación solo con crédito no requieren formulario. */
async function credencialDe({ medio, monto }: ParteDelPlan, contexto: ContextoDelCobro): Promise<Credencial> {
  const llave = contexto.vista.credenciales?.llavePublica;
  if (!llave) return { tipo: "token", token: contexto.tokenDeDemostracion };
  if (medio === "BILLETERA" || monto === "0.00") return { tipo: "token", token: "" };
  if (contexto.vista.credenciales?.formulario === "CHECKOUT_CUSTOM")
    return credencialDeCheckout({ medio, monto }, contexto, llave);
  if (medio === "YAPE") {
    const token = await crearTokenDeYape(llave, { ...contexto.datos.yape, monto });
    return token.tipo === "error" ? token : { tipo: "token", token: token.id };
  }
  const token = await crearTokenDeTarjeta(llave, { ...contexto.datos.tarjeta, correo: contexto.correo });
  if (token.tipo === "error") return token;
  return { tipo: "token", token: token.id, dispositivo: await huellaDelDispositivo(llave) };
}

function leerRespuesta(respuesta: RespuestaDelPago): ResultadoDeLaParte {
  if (respuesta.tipo === "error") return { tipo: "invalida", mensaje: respuesta.mensaje, errores: respuesta.errores };
  const { resultado } = respuesta;
  if (resultado.esperaQr) return { tipo: "esperaQr" };
  if (resultado.aprobado) return { tipo: "aprobada", confirmada: resultado.estado === "CONFIRMADA" };
  return { tipo: "rechazada", mensaje: resultado.mensaje ?? NO_APROBADO };
}

/** Crea el token del medio, pide el cobro de la parte y, si el banco lo pide, verifica la tarjeta. */
export async function cobrarParte(parte: ParteDelPlan, contexto: ContextoDelCobro): Promise<ResultadoDeLaParte> {
  if (contexto.sigueActivo?.() === false) return { tipo: "rechazada", mensaje: NO_APROBADO };
  const credencial = await credencialDe(parte, contexto);
  if (credencial.tipo === "error") return { tipo: "rechazada", mensaje: credencial.mensaje };
  if (contexto.sigueActivo?.() === false) return { tipo: "rechazada", mensaje: NO_APROBADO };
  const { codigo, vista, objetivo, acepta, correo, otroCorreo } = contexto;
  const { token, dispositivo } = credencial;
  const respuesta = await pagarReserva(codigo, {
    objetivo,
    medio: parte.medio,
    monto: parte.monto,
    token,
    dispositivo,
    correo: otroCorreo ? correo : undefined,
    ...contexto.comprobante,
    aceptaCondiciones: acepta,
    versionDeCondiciones: vista.condiciones.version,
  });
  const final = await seguirConElBanco(respuesta, { codigo, vista, token, dispositivo, monto: parte.monto, correo, otroCorreo, alVerificar: contexto.alVerificar });
  return leerRespuesta(final);
}
