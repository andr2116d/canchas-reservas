import type { AdelantoGuardado } from './guardado-del-adelanto';
import type { PorcentajeDeAdelanto } from './porcentaje-de-adelanto.value-object';

export const ADELANTO_REPOSITORY = Symbol('ADELANTO_REPOSITORY');

/** Un adelanto guardado, con quién lo guardó y cuándo empezó a regir. */
export interface VersionDelAdelanto extends AdelantoGuardado {
  guardadoEn: Date;
  guardadoPor: string;
}

/** Decide qué guardar a partir de la versión vigente: nada, un adelanto nuevo, o lanza un conflicto. */
export type DecidirAdelanto = (
  actual: AdelantoGuardado | undefined,
) => PorcentajeDeAdelanto | undefined;

/** Puerto de las versiones del adelanto mínimo. Nunca se editan ni se borran: se agregan. */
export interface AdelantoRepository {
  /** La última versión guardada, o nada si nunca se definió. */
  vigente(): Promise<VersionDelAdelanto | undefined>;

  /** Versiones guardadas, de la más reciente a la más antigua. */
  historial(): Promise<VersionDelAdelanto[]>;

  /**
   * Un guardado a la vez: lee la vigente, decide y, si hay qué guardar, agrega la versión, todo
   * en una transacción. Devuelve si cambió y la versión que rige al terminar.
   */
  guardarSegun(
    decidir: DecidirAdelanto,
    autor: { id: number; en: Date },
  ): Promise<{ cambio: boolean; vigente: VersionDelAdelanto | undefined }>;
}
