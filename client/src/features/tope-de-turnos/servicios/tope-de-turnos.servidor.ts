import { consultarPaginaPrivada } from "@/compartido/sesion/consultar-pagina-privada";
import type { TopeConsultado } from "./tope-de-turnos";

/** El tope de turnos seguidos por reserva que rige, o el de por defecto. */
export function consultarTope(): Promise<TopeConsultado> {
  return consultarPaginaPrivada("tope-de-turnos", "No pudimos cargar los turnos seguidos por reserva.");
}
