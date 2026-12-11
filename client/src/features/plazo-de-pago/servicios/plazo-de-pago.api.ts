import { guardarVersion, type ResultadoDeVersion } from "@/compartido/api/guardar-version";
import type { DatosDelPlazo } from "../esquemas/plazo-de-pago.schema";

/** Guarda el plazo sobre la versión que se editó; si otra persona lo cambió, trae su versión. */
export const guardarPlazo = (datos: DatosDelPlazo, versionLeida: number | null): Promise<ResultadoDeVersion> =>
  guardarVersion("/api/plazo-de-pago", { minutos: datos.minutos, versionLeida });
