import { escucharAvisos } from "@/compartido/avisos/canal-de-avisos";
import { consultarEnVivo } from "@/compartido/disponibilidad/consultar-en-vivo";
import type { EscucharCambios, ResultadoEnVivo } from "@/compartido/disponibilidad/use-consulta-en-vivo";
import type { MiReserva, MisReservas } from "./reservas";

/** Próximas y la página pedida del historial. */
export function consultarMisReservas(pagina: number, senal?: AbortSignal): Promise<ResultadoEnVivo<MisReservas>> {
  return consultarEnVivo(pagina === 1 ? "/api/reservas" : `/api/reservas?pagina=${pagina}`, senal);
}

/** Una reserva propia, para volver a pedirla cuando algo cambia. */
export function consultarMiReservaEnVivo(codigo: string, senal?: AbortSignal): Promise<ResultadoEnVivo<MiReserva>> {
  return consultarEnVivo(`/api/reservas/${encodeURIComponent(codigo)}`, senal);
}

/** Las reservas de la persona cambian: lo avisa su canal con sesión. */
export const escucharMisReservas: EscucharCambios = ({ alCambiar }) => escucharAvisos(alCambiar, "reservas");
