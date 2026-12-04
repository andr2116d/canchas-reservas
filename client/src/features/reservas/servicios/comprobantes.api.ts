import { enviarJson } from "@/compartido/api/enviar-json";

export type TipoDeComprobante = "BOLETA" | "FACTURA" | "NOTA_DE_CREDITO";

/** Un comprobante electrónico de la reserva y en qué va con SUNAT. */
export interface ComprobanteDeLaReserva {
  id: number;
  tipo: TipoDeComprobante;
  serie: string;
  numero: number;
  total: string;
  emitidoEn: string;
  estado: "POR_ENVIAR" | "ACEPTADO" | "RECHAZADO";
}

const ruta = (codigo: string) => `/api/reservas/${encodeURIComponent(codigo)}/comprobantes`;

/** Los comprobantes de la reserva propia; si no se pudieron leer, ninguno. */
export async function listarComprobantes(codigo: string): Promise<ComprobanteDeLaReserva[]> {
  const respuesta = await enviarJson<ComprobanteDeLaReserva[]>(ruta(codigo), "GET");
  return respuesta.tipo === "aceptado" ? respuesta.cuerpo : [];
}

/** La dirección para descargar el comprobante en PDF (representación impresa) o en XML firmado. */
export const rutaDeDescarga = (codigo: string, id: number, formato: "pdf" | "xml") => `${ruta(codigo)}/${id}/${formato}`;
