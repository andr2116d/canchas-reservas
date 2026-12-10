import { guardarVersion, type ResultadoDeVersion } from "@/compartido/api/guardar-version";
import type { TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import type { DatosDeTarifa } from "../esquemas/tarifa.schema";

/** Guarda la tarifa del tipo sobre la versión que se editó; si otra persona la cambió, trae su versión. */
export const guardarTarifa = (tipo: TipoDeCancha, datos: DatosDeTarifa, versionLeida: number | null): Promise<ResultadoDeVersion> =>
  guardarVersion(`/api/tarifas/${tipo}`, { ...datos, versionLeida });
