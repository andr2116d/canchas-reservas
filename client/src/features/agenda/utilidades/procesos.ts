import type { AccionDeLaAgenda } from "../servicios/agenda";

/** El panel del personal donde se abre la agenda: cada uno tiene sus propias páginas de proceso. */
export type PanelDelPersonal = "/recepcion" | "/administracion";

export interface ProcesoDeLaAgenda {
  texto: string;
  ruta: (codigo: string, panel: PanelDelPersonal) => string;
}

const enLaReserva = (proceso: string) => (codigo: string, panel: PanelDelPersonal) => `${panel}/reservas/${encodeURIComponent(codigo)}/${proceso}`;

/**
 * Dónde se hace cada acción. La agenda solo enlaza: la lógica vive en su proceso.
 * Una acción aparece en la agenda cuando su proceso se agrega aquí.
 */
export const PROCESOS_DE_LA_AGENDA: Partial<Record<AccionDeLaAgenda, ProcesoDeLaAgenda>> = {
  CHECK_IN: { texto: "Hacer check-in", ruta: (codigo) => `/recepcion/reservas/${encodeURIComponent(codigo)}/check-in` },
  GESTIONAR_MATERIAL: { texto: "Gestionar material", ruta: (codigo) => `/recepcion/reservas/${encodeURIComponent(codigo)}/material` },
  FINALIZAR: { texto: "Finalizar turno", ruta: enLaReserva("finalizacion") },
  MARCAR_AUSENTE: { texto: "Marcar ausente", ruta: enLaReserva("ausencia") },
  CORREGIR_AUSENCIA: { texto: "Corregir ausencia", ruta: enLaReserva("ausencia") },
  QUITAR_TURNOS: { texto: "Quitar turnos", ruta: enLaReserva("quitar-turnos") },
  CONTINUAR_TURNO: { texto: "Continuar turno", ruta: enLaReserva("continuacion") },
  CANCELAR: { texto: "Cancelar", ruta: enLaReserva("cancelacion") },
  // Solo recepción reubica: el server no ofrece esta acción a administración.
  REUBICAR: { texto: "Reubicar", ruta: (codigo) => `/recepcion/reservas/${encodeURIComponent(codigo)}/reubicacion` },
};

/** El panel de una ruta de la agenda, como `/administracion/agenda` o `/recepcion`. */
export function panelDe(ruta: string): PanelDelPersonal {
  return ruta.startsWith("/administracion") ? "/administracion" : "/recepcion";
}

/** Los procesos que el estado permite y que ya existen, en el orden que dio el server. */
export function procesosDisponibles(acciones: AccionDeLaAgenda[]): ProcesoDeLaAgenda[] {
  return acciones.flatMap((accion) => {
    const proceso = PROCESOS_DE_LA_AGENDA[accion];
    return proceso ? [proceso] : [];
  });
}
