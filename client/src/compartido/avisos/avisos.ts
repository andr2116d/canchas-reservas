import { enviarJson, type RespuestaDeLaApi } from "../api/enviar-json";
import type { Rol } from "../sesion/destino-de-sesion";

export type TipoDeAviso = "NUEVO_RECLAMO" | "RECLAMO_RESPONDIDO" | "NUEVA_RESERVA" | "RESERVA_VENCIDA" | "RESERVA_AUSENTE" | "CANCELACION_CON_DEVOLUCION";

export interface Aviso {
  id: number;
  tipo: TipoDeAviso;
  referencia: string;
  creadoEn: string;
  leido: boolean;
}

export interface AvisosPropios {
  sinLeer: number;
  avisos: Aviso[];
}

export function consultarAvisos(): Promise<RespuestaDeLaApi<AvisosPropios>> {
  return enviarJson<AvisosPropios>("/api/avisos", "GET");
}

export function marcarAvisoLeido(id: number): Promise<RespuestaDeLaApi<undefined>> {
  return enviarJson(`/api/avisos/${id}/lectura`, "POST");
}

export function marcarTodosLeidos(): Promise<RespuestaDeLaApi<undefined>> {
  return enviarJson("/api/avisos/lectura", "POST");
}

/** Dónde ve cada rol las reservas nuevas: recepción, en su agenda; administración, en el historial. */
const RESERVAS_DEL_ROL: Record<Rol, string> = {
  RECEPCIONISTA: "/recepcion",
  ADMINISTRADOR: "/administracion/historial?categoria=RESERVAS",
  JUGADOR: "/inicio/reservar",
};

/** Dónde atiende cada rol una devolución pendiente: recepción, en su agenda; administración, en el historial. */
const CANCELACIONES_DEL_ROL: Record<Rol, string> = {
  ...RESERVAS_DEL_ROL,
  ADMINISTRADOR: "/administracion/historial?categoria=RESERVAS&accion=CANCELACION",
};

/** El texto y el destino de cada tipo de aviso; la API solo manda el tipo y la referencia. */
export function describirAviso({ tipo, referencia }: Pick<Aviso, "tipo" | "referencia">, rol: Rol): { titulo: string; enlace: string } {
  if (tipo === "NUEVA_RESERVA") return { titulo: `Nueva reserva ${referencia}`, enlace: RESERVAS_DEL_ROL[rol] };
  if (tipo === "RESERVA_VENCIDA") return { titulo: `Tu reserva ${referencia} venció`, enlace: `/inicio/mis-reservas/${referencia}` };
  // Si no está de acuerdo, el aviso lo lleva al Libro de Reclamaciones.
  if (tipo === "RESERVA_AUSENTE") return { titulo: `Marcamos tu reserva ${referencia} como ausente. Si no estás de acuerdo, déjanos tu reclamo`, enlace: "/libro-de-reclamaciones" };
  if (tipo === "CANCELACION_CON_DEVOLUCION") return { titulo: `Cancelación con devolución pendiente: ${referencia}`, enlace: CANCELACIONES_DEL_ROL[rol] };
  if (tipo === "NUEVO_RECLAMO") return { titulo: `Nueva hoja de reclamación ${referencia}`, enlace: `/administracion/reclamos/${referencia}` };
  return { titulo: `Respondimos tu hoja ${referencia}`, enlace: `/inicio/reclamos/${referencia}` };
}
