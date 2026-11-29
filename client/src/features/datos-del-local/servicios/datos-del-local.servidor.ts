import { consultarPaginaPrivada } from "@/compartido/sesion/consultar-pagina-privada";
import type { DatosDelLocalConsultados } from "./datos-del-local";

/** Los datos del local vigentes, consultados con la sesión de quien abre la página. */
export function consultarDatosDelLocal(): Promise<DatosDelLocalConsultados> {
  return consultarPaginaPrivada("datos-del-local", "No pudimos cargar los datos del local.");
}
