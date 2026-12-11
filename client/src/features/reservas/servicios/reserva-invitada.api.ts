import { enviarJson } from "@/compartido/api/enviar-json";
import type { MiReserva, OtraCanchaLibre } from "./reservas";
import { otrasCanchasDe } from "./reservas.api";

export interface PedidoDeReservaInvitada {
  canchaId: number;
  fecha: string;
  desde: string;
  turnos?: number;
  precio: string;
  adelanto: string;
  adicionales: number[];
  nombres: string;
  apellidos: string;
  fechaNacimiento: string;
  celular: string;
  versionLegalAceptada: string;
}

export type ResultadoDeCodigo =
  | { tipo: "enviado"; id: string }
  | { tipo: "error"; mensaje: string; errores: Record<string, string> };

export type ResultadoDeVerificacion =
  | { tipo: "verificado" }
  | { tipo: "error"; mensaje: string; errores: Record<string, string> };

export type ResultadoDeSepararInvitada =
  | { tipo: "separada"; codigo: string }
  | { tipo: "montos-cambiaron"; mensaje: string }
  | { tipo: "rechazada"; mensaje: string; errores: Record<string, string>; otrasCanchas?: OtraCanchaLibre[] };

export type ResultadoDeAccesoInvitado =
  | { tipo: "abierta" }
  | { tipo: "invalida"; mensaje: string };

export type ResultadoDeConsultaInvitada =
  | { tipo: "lista"; reserva: MiReserva }
  | { tipo: "sin-acceso" }
  | { tipo: "error"; mensaje: string };

export type ResultadoDeVinculacionInvitada =
  | { tipo: "vinculada" }
  | { tipo: "error"; mensaje: string };

const RUTA = "/api/reservas-invitadas";

export async function pedirCodigoInvitado(correo: string, desafio: string): Promise<ResultadoDeCodigo> {
  const res = await enviarJson<{ id: string }>(`${RUTA}/codigos`, "POST", { correo, desafio });
  if (res.tipo === "aceptado") return { tipo: "enviado", id: res.cuerpo.id };
  if (res.tipo === "sin-conexion") return { tipo: "error", mensaje: res.mensaje, errores: {} };
  return { tipo: "error", mensaje: res.mensaje, errores: res.errores };
}

export async function verificarCodigoInvitado(id: string, codigo: string): Promise<ResultadoDeVerificacion> {
  const res = await enviarJson<void>(`${RUTA}/verificacion`, "POST", { id, codigo });
  if (res.tipo === "aceptado") return { tipo: "verificado" };
  if (res.tipo === "sin-conexion") return { tipo: "error", mensaje: res.mensaje, errores: {} };
  return { tipo: "error", mensaje: res.mensaje, errores: res.errores };
}

export async function separarComoInvitado(pedido: PedidoDeReservaInvitada): Promise<ResultadoDeSepararInvitada> {
  const res = await enviarJson<{ codigo: string }>(RUTA, "POST", pedido);
  if (res.tipo === "aceptado") return { tipo: "separada", codigo: res.cuerpo.codigo };
  if (res.tipo === "sin-conexion") return { tipo: "rechazada", mensaje: res.mensaje, errores: {} };
  const { precio, adelanto } = res.datos ?? {};
  if (typeof precio === "string" && typeof adelanto === "string") {
    return { tipo: "montos-cambiaron", mensaje: res.mensaje };
  }
  const otrasCanchas = otrasCanchasDe(res.datos);
  return { tipo: "rechazada", mensaje: res.mensaje, errores: res.errores, ...(otrasCanchas && { otrasCanchas }) };
}

export async function abrirReservaInvitada(codigo: string, clave: string): Promise<ResultadoDeAccesoInvitado> {
  const res = await enviarJson<void>(`${RUTA}/${encodeURIComponent(codigo)}/acceso`, "POST", { clave });
  if (res.tipo === "aceptado") return { tipo: "abierta" };
  return { tipo: "invalida", mensaje: res.mensaje };
}

export async function consultarReservaInvitada(codigo: string): Promise<ResultadoDeConsultaInvitada> {
  const res = await enviarJson<MiReserva>(`/api/reservas/${encodeURIComponent(codigo)}`, "GET");
  if (res.tipo === "aceptado") return { tipo: "lista", reserva: res.cuerpo };
  if (res.tipo === "rechazado" && (res.estado === 401 || res.estado === 404)) return { tipo: "sin-acceso" };
  return { tipo: "error", mensaje: res.mensaje };
}

export async function vincularReservaInvitada(codigo: string): Promise<ResultadoDeVinculacionInvitada> {
  const res = await enviarJson<void>(`${RUTA}/${encodeURIComponent(codigo)}/vinculacion`, "POST");
  if (res.tipo === "aceptado") return { tipo: "vinculada" };
  return { tipo: "error", mensaje: res.mensaje };
}
