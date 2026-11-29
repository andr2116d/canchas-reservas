import type { MotivoDeCancelacion } from "../servicios/cancelaciones";

/** El panel de cada página de proceso y a dónde vuelve después de cancelar. */
export type PanelDelPersonal = "/recepcion" | "/administracion";

/** El motivo que llega en la dirección (desde «Por emergencia»); si no sirve, a pedido del cliente. */
export const motivoDeLaDireccion = (texto: string | string[] | undefined): MotivoDeCancelacion =>
  texto === "FALLA_DEL_LOCAL" ? "FALLA_DEL_LOCAL" : "A_PEDIDO_DEL_CLIENTE";

/** Vuelve a «Cancelaciones» si de ahí vino; si no, a la agenda del panel. */
export const volverDesde = (panel: PanelDelPersonal, desde: string | string[] | undefined) =>
  desde === "cancelaciones" ? `${panel}/cancelaciones` : panel === "/recepcion" ? "/recepcion" : "/administracion/agenda";
