import { guardarVersion, type ResultadoDeVersion } from "@/compartido/api/guardar-version";
import type { DatosDelFormularioDelLocal } from "../esquemas/datos-del-local.schema";

/** Guarda los datos del local sobre la versión que se editó; si otra persona los cambió, trae su versión. */
export const guardarDatosDelLocal = (datos: DatosDelFormularioDelLocal, versionLeida: number | null): Promise<ResultadoDeVersion> =>
  guardarVersion("/api/datos-del-local", { ...datos, versionLeida });
