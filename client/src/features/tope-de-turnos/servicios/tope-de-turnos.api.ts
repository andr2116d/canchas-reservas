import { guardarVersion, type ResultadoDeVersion } from "@/compartido/api/guardar-version";

/** Guarda el tope sobre la versión que se editó; si otra persona lo cambió, trae su versión. */
export const guardarTope = (datos: { turnos: string }, versionLeida: number | null): Promise<ResultadoDeVersion> =>
  guardarVersion("/api/tope-de-turnos", { turnos: datos.turnos, versionLeida });
