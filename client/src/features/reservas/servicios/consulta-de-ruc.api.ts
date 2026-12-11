import { enviarJson } from "@/compartido/api/enviar-json";

export type ResultadoDeConsultaDeRuc =
  | { tipo: "encontrado"; razonSocial: string; direccion: string | null; condicion: string | null }
  | { tipo: "inactivo"; estado: string }
  | { tipo: "no-encontrado" }
  | { tipo: "no-disponible" };

const NO_DISPONIBLE: ResultadoDeConsultaDeRuc = { tipo: "no-disponible" };

/** Consulta razón social y dirección fiscal de un RUC (por sesión o por reserva invitada). */
export async function consultarRuc(ruc: string, codigoDeReserva?: string): Promise<ResultadoDeConsultaDeRuc> {
  const ruta = codigoDeReserva
    ? `/api/reservas/${encodeURIComponent(codigoDeReserva)}/consulta-de-ruc`
    : "/api/consultas-de-ruc";
  const respuesta = await enviarJson<unknown>(ruta, "POST", { ruc });
  if (respuesta.tipo !== "aceptado") return NO_DISPONIBLE;
  return leerResultado(respuesta.cuerpo);
}

function leerResultado(datos: unknown): ResultadoDeConsultaDeRuc {
  if (!datos || typeof datos !== "object") return NO_DISPONIBLE;
  const cuerpo = datos as Record<string, unknown>;
  if (cuerpo.tipo === "no-encontrado" || cuerpo.tipo === "no-disponible") return { tipo: cuerpo.tipo };
  if (cuerpo.tipo === "inactivo" && typeof cuerpo.estado === "string") {
    return { tipo: "inactivo", estado: cuerpo.estado };
  }
  if (cuerpo.tipo === "encontrado" && typeof cuerpo.razonSocial === "string") {
    return {
      tipo: "encontrado",
      razonSocial: cuerpo.razonSocial,
      direccion: typeof cuerpo.direccion === "string" ? cuerpo.direccion : null,
      condicion: typeof cuerpo.condicion === "string" ? cuerpo.condicion : null,
    };
  }
  return NO_DISPONIBLE;
}
