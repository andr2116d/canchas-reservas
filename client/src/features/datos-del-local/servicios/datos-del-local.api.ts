import { guardarVersion, type ResultadoDeVersion } from "@/compartido/api/guardar-version";
import type { DatosDelFormularioDelLocal } from "../esquemas/datos-del-local.schema";

/** Guarda los datos del local; `cambio` es falso si ya tenía esos mismos. */
export const guardarDatosDelLocal = (datos: DatosDelFormularioDelLocal): Promise<ResultadoDeVersion> => guardarVersion("/api/datos-del-local", datos);
