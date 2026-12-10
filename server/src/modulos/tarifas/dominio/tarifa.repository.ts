import type { TarifaGuardada } from './guardado-de-la-tarifa';
import type { Tarifa } from './tarifa';
import type { TipoDeCancha } from '../../../compartido/dominio/tipo-de-cancha';

export const TARIFA_REPOSITORY = Symbol('TARIFA_REPOSITORY');

/** Una tarifa guardada, con quién la guardó y cuándo empezó a regir. */
export interface VersionDeTarifa extends TarifaGuardada {
  guardadaEn: Date;
  guardadaPor: string;
}

/** Decide qué guardar a partir de la versión vigente del tipo: nada, una tarifa nueva o un conflicto. */
export type DecidirTarifa = (
  actual: TarifaGuardada | undefined,
) => Tarifa | undefined;

/** Puerto de las versiones de tarifas. Nunca se editan ni se borran: se agregan. */
export interface TarifaRepository {
  /** La última versión agregada del tipo, o nada si nunca se definió. */
  vigente(tipo: TipoDeCancha): Promise<VersionDeTarifa | undefined>;

  /** Versiones del tipo, de la más reciente a la más antigua. */
  historial(tipo: TipoDeCancha): Promise<VersionDeTarifa[]>;

  /**
   * Un guardado a la vez por tipo: lee la vigente, decide y, si hay qué guardar, agrega la
   * versión, todo en una transacción. Devuelve si cambió y la versión que rige al terminar.
   */
  guardarSegun(
    tipo: TipoDeCancha,
    decidir: DecidirTarifa,
    autor: { id: number; en: Date },
  ): Promise<{ cambio: boolean; vigente: VersionDeTarifa | undefined }>;
}
