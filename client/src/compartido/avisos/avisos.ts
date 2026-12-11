import { enviarJson, type RespuestaDeLaApi } from "../api/enviar-json";
import type { Rol } from "../sesion/destino-de-sesion";

export type TipoDeAviso = "NUEVO_RECLAMO" | "RECLAMO_RESPONDIDO" | "NUEVA_RESERVA" | "RESERVA_PAGADA" | "RESERVA_VENCIDA" | "RESERVA_AUSENTE" | "CANCELACION_CON_DEVOLUCION" | "RESERVA_CANCELADA" | "DEVOLUCION_REGISTRADA" | "CREDITO_HABILITADO" | "RESERVA_REUBICADA" | "RESERVA_AFECTADA_POR_EMERGENCIA" | "RESTABLECIMIENTO_SOLICITADO" | "PICO_DE_HOJAS" | "RECLAMO_POR_VENCER" | "RECLAMO_VENCIDO";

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
  JUGADOR: "/reservar",
};

/** Dónde atiende cada rol lo pendiente por devolver o acreditar. */
const CANCELACIONES_DEL_ROL: Record<Rol, string> = {
  RECEPCIONISTA: "/recepcion/cancelaciones",
  ADMINISTRADOR: "/administracion/cancelaciones",
  JUGADOR: "/inicio/mis-reservas",
};

type Descripcion = { titulo: string; enlace: string };
/** Nombre corto del personal por su cuenta, para los avisos que lo nombran. */
export type NombresDelPersonal = Record<string, string>;
const deLaReserva = (referencia: string) => `/inicio/mis-reservas/${referencia}`;

/** Cada tipo de aviso dicho para quien lo recibe; la API solo manda el tipo y la referencia. */
const DESCRIPCIONES: Record<TipoDeAviso, (referencia: string, rol: Rol, nombres: NombresDelPersonal) => Descripcion> = {
  // La referencia es la cuenta de la recepcionista; su nombre se pide aparte porque el aviso no guarda datos personales.
  RESTABLECIMIENTO_SOLICITADO: (referencia, _rol, nombres) => ({
    titulo: `${nombres[referencia] ?? "Una recepcionista"} pidió restablecer su contraseña`,
    enlace: `/administracion/recepcionistas/${referencia}`,
  }),
  NUEVA_RESERVA: (referencia, rol) => ({ titulo: `Nueva reserva ${referencia}`, enlace: RESERVAS_DEL_ROL[rol] }),
  CANCELACION_CON_DEVOLUCION: (referencia, rol) => ({ titulo: `Cancelación con devolución pendiente: ${referencia}`, enlace: CANCELACIONES_DEL_ROL[rol] }),
  // El titular ve su reserva; el personal, dónde sigue las reservas.
  RESERVA_PAGADA: (referencia, rol) =>
    rol === "JUGADOR"
      ? { titulo: `Recibimos el pago de tu reserva ${referencia}`, enlace: deLaReserva(referencia) }
      : { titulo: `Pago en línea de la reserva ${referencia}`, enlace: RESERVAS_DEL_ROL[rol] },
  RESERVA_VENCIDA: (referencia) => ({ titulo: `Tu reserva ${referencia} venció`, enlace: deLaReserva(referencia) }),
  // Si no está de acuerdo, el aviso lo lleva al Libro de Reclamaciones.
  RESERVA_AUSENTE: (referencia) => ({ titulo: `Marcamos tu reserva ${referencia} como ausente. Si no estás de acuerdo, déjanos tu reclamo`, enlace: "/libro-de-reclamaciones" }),
  RESERVA_REUBICADA: (referencia) => ({ titulo: `Cambiamos la cancha de tu reserva ${referencia}`, enlace: deLaReserva(referencia) }),
  RESERVA_AFECTADA_POR_EMERGENCIA: (referencia) => ({
    titulo: `Tu reserva ${referencia} fue afectada por una emergencia: elige devolución, reprogramación o crédito`,
    enlace: deLaReserva(referencia),
  }),
  RESERVA_CANCELADA: (referencia) => ({ titulo: `Se canceló tu reserva ${referencia}`, enlace: deLaReserva(referencia) }),
  DEVOLUCION_REGISTRADA: (referencia) => ({ titulo: `Registramos una devolución de tu reserva ${referencia}`, enlace: deLaReserva(referencia) }),
  CREDITO_HABILITADO: (referencia) => ({ titulo: `Ya tienes el crédito de tu reserva ${referencia}`, enlace: "/inicio/mis-reservas" }),
  NUEVO_RECLAMO: (referencia) => ({ titulo: `Nueva hoja de reclamación ${referencia}`, enlace: `/administracion/reclamos/${referencia}` }),
  PICO_DE_HOJAS: () => ({ titulo: "Llegaron muchas hojas de reclamación en una hora: revisa si son reales", enlace: "/administracion/reclamos" }),
  RECLAMO_POR_VENCER: (referencia) => ({ titulo: `La hoja ${referencia} está por vencer: quedan 3 días hábiles o menos para responderla`, enlace: `/administracion/reclamos/${referencia}` }),
  RECLAMO_VENCIDO: (referencia) => ({ titulo: `La hoja ${referencia} venció sin respuesta: respóndela cuanto antes`, enlace: `/administracion/reclamos/${referencia}` }),
  RECLAMO_RESPONDIDO: (referencia) => ({ titulo: `Respondimos tu hoja ${referencia}`, enlace: `/inicio/reclamos/${referencia}` }),
};

/** El texto y el destino de cada tipo de aviso. */
export function describirAviso({ tipo, referencia }: Pick<Aviso, "tipo" | "referencia">, rol: Rol, nombres: NombresDelPersonal = {}): Descripcion {
  return DESCRIPCIONES[tipo](referencia, rol, nombres);
}
