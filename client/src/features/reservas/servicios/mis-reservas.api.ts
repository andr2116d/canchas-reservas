import { escucharAvisos } from "@/compartido/avisos/canal-de-avisos";
import { enviarJson } from "@/compartido/api/enviar-json";
import type { EscucharCambios, ResultadoEnVivo } from "@/compartido/disponibilidad/use-consulta-en-vivo";
import type { MiReserva, MisReservas } from "./reservas";

async function consultar<T>(ruta: string, senal?: AbortSignal): Promise<ResultadoEnVivo<T>> {
  const respuesta = await enviarJson<T>(ruta, "GET", undefined, senal);
  if (respuesta.tipo === "aceptado") return { tipo: "consultado", valor: respuesta.cuerpo };
  const primerError = respuesta.tipo === "rechazado" ? Object.values(respuesta.errores)[0] : undefined;
  return { tipo: "error", mensaje: primerError ?? respuesta.mensaje };
}

/** Próximas y la página pedida del historial. */
export function consultarMisReservas(pagina: number, senal?: AbortSignal): Promise<ResultadoEnVivo<MisReservas>> {
  return consultar(pagina === 1 ? "/api/reservas" : `/api/reservas?pagina=${pagina}`, senal);
}

/** Una reserva propia, para volver a pedirla cuando algo cambia. */
export function consultarMiReservaEnVivo(codigo: string, senal?: AbortSignal): Promise<ResultadoEnVivo<MiReserva>> {
  return consultar(`/api/reservas/${encodeURIComponent(codigo)}`, senal);
}

/** Las reservas de la persona cambian: lo avisa su canal con sesión. */
export const escucharMisReservas: EscucharCambios = ({ alCambiar }) => escucharAvisos(alCambiar, "reservas");
