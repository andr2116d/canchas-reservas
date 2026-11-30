import { enviarJson } from "@/compartido/api/enviar-json";

export interface Resumen {
  efectivoEsperado: number;
  filas: { concepto: string; metodo: string; cobrado: number; devuelto: number; neto: number }[];
  operaciones: { id: number; concepto: string; metodo: string; numeroOperacion: string; hora: string; centimos: number }[];
}
export interface Conteo { efectivoContado: string; observacion: string }
export interface Pendiente extends Resumen, Conteo {
  id: number; cierreId: number; motivo: string; cerradoEn: string;
}
export interface CajaActual extends Resumen { version: string; pendientes: Pendiente[] }
export interface Cierres {
  titulares: { id: number; nombre: string }[];
  pagina: number;
  paginas: number;
  cierres: {
    id: number; titular: string; cerradoEn: string; efectivoContado: string;
    efectivoEsperado: string; observacion: string | null;
    reaperturas: {
      id: number; administrador: string; motivo: string; reabiertoEn: string;
      correccion: { corregidoEn: string; efectivoContado: string; observacion: string | null } | null;
    }[];
  }[];
}

const recepcion = "/api/recepcion/caja";
const administracion = "/api/administracion/caja/cierres";

export const consultarCaja = (senal: AbortSignal) => enviarJson<CajaActual>(recepcion, "GET", undefined, senal);
export const listarCierres = (consulta: string, senal: AbortSignal) => enviarJson<Cierres>(administracion + consulta, "GET", undefined, senal);
export const cerrarCaja = (data: Conteo & { version: string }) => enviarJson(`${recepcion}/cierres`, "POST", data);
export const corregirCaja = (id: number, data: Conteo) => enviarJson(`${recepcion}/reaperturas/${id}/correccion`, "POST", data);
export const reabrirCaja = (id: number, motivo: string) => enviarJson(`${administracion}/${id}/reaperturas`, "POST", { motivo });
