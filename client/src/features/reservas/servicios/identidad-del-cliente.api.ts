import { enviarJson } from "@/compartido/api/enviar-json";
import type { TipoDocumento } from "@/compartido/formulario/reglas-de-datos-personales";

/** Lo que recepción ve para validar una cuenta: sin el número del documento. */
export interface IdentidadDelCliente {
  nombres: string;
  apellidos: string;
  tipoDocumento: TipoDocumento;
  validadaEn: string | null;
}

/** Lo que recepción lee del documento físico del titular. */
export interface DatosDelDocumento {
  numeroDocumento: string;
  nombres: string;
  apellidos: string;
  fechaNacimiento: string;
}

const ruta = (clienteId: number) => `/api/recepcion/clientes/${clienteId}/identidad`;

export function consultarIdentidad(clienteId: number, senal: AbortSignal) {
  return enviarJson<IdentidadDelCliente>(ruta(clienteId), "GET", undefined, senal);
}

export function validarIdentidad(clienteId: number, datos: DatosDelDocumento) {
  return enviarJson<{ validadaEn: string }>(`${ruta(clienteId)}/validacion`, "POST", datos);
}
