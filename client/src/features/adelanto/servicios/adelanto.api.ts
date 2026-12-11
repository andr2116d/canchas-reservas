import { guardarVersion, type ResultadoDeVersion } from "@/compartido/api/guardar-version";
import type { DatosDelAdelanto } from "../esquemas/adelanto.schema";

/** Guarda el adelanto sobre la versión que se editó; si otra persona lo cambió, trae su versión. */
export const guardarAdelanto = (datos: DatosDelAdelanto, versionLeida: number | null): Promise<ResultadoDeVersion> =>
  guardarVersion("/api/adelanto", { porcentaje: datos.porcentaje, versionLeida });
