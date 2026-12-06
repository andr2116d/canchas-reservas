import { horaEnLima } from "@/compartido/ui/fecha-en-lima";
import { diaLargo } from "@/compartido/ui/textos-del-local";

interface PartidoParaElEquipo {
  fecha: string;
  desde: string;
  cancha: string;
  /** Desde cuándo se hace el check-in. */
  llegada: string;
  direccion: string | null;
}

/** El mensaje que el titular manda a su grupo: cuándo, dónde y desde qué hora llegar. */
export function mensajeParaElEquipo({ fecha, desde, cancha, llegada, direccion }: PartidoParaElEquipo): string {
  const partido = `Jugamos el ${diaLargo(fecha).replace(",", "")} a las ${desde} en La Previa, ${cancha}. Lleguen desde las ${horaEnLima(llegada)}.`;
  return direccion ? `${partido} ${direccion}.` : partido;
}
