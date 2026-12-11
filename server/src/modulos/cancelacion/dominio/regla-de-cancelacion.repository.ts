import type { ReglaGuardada } from './guardado-de-la-regla';
import type { ReglaDeCancelacion } from './regla-de-cancelacion';

export const REGLA_DE_CANCELACION_REPOSITORY = Symbol(
  'REGLA_DE_CANCELACION_REPOSITORY',
);

/** Una regla guardada, con quién la guardó y cuándo empezó a regir. */
export interface VersionDeLaRegla extends ReglaGuardada {
  guardadaEn: Date;
  guardadaPor: string;
}

/** Decide qué guardar a partir de la versión vigente: nada, una regla nueva, o lanza un conflicto. */
export type DecidirRegla = (
  actual: ReglaGuardada | undefined,
) => ReglaDeCancelacion | undefined;

/** Puerto de las versiones de la regla de cancelación. Nunca se editan ni se borran: se agregan. */
export interface ReglaDeCancelacionRepository {
  /** La última versión agregada, o nada si nunca se definió. */
  vigente(): Promise<VersionDeLaRegla | undefined>;

  /** Versiones guardadas, de la más reciente a la más antigua. */
  historial(): Promise<VersionDeLaRegla[]>;

  /**
   * Un guardado a la vez: lee la vigente, decide y, si hay qué guardar, agrega la versión, todo
   * en una transacción. Devuelve si cambió y la versión que rige al terminar.
   */
  guardarSegun(
    decidir: DecidirRegla,
    autor: { id: number; en: Date },
  ): Promise<{ cambio: boolean; vigente: VersionDeLaRegla | undefined }>;
}
