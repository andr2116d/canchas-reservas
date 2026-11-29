import { guardarVersion, type ResultadoDeVersion } from "@/compartido/api/guardar-version";
import type { DatosDeVentana } from "../esquemas/ventana-de-llegada.schema";

/** Guarda la ventana con los minutos como números; `cambio` es falso si ya tenía esos mismos. */
export const guardarVentanaDeLlegada = ({ minutosAntes, minutosDespues }: DatosDeVentana): Promise<ResultadoDeVersion> =>
  guardarVersion("/api/ventana-de-llegada", { minutosAntes: Number(minutosAntes), minutosDespues: Number(minutosDespues) });
