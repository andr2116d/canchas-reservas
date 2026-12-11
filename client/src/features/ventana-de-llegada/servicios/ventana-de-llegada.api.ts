import { guardarVersion, type ResultadoDeVersion } from "@/compartido/api/guardar-version";
import type { DatosDeVentana } from "../esquemas/ventana-de-llegada.schema";

/** Guarda la ventana con los minutos como números, sobre la versión que se editó. */
export const guardarVentanaDeLlegada = ({ minutosAntes, minutosDespues }: DatosDeVentana, versionLeida: number | null): Promise<ResultadoDeVersion> =>
  guardarVersion("/api/ventana-de-llegada", { minutosAntes: Number(minutosAntes), minutosDespues: Number(minutosDespues), versionLeida });
