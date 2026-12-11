import type { TopeGuardado } from './guardado-del-tope';
import type { TopeDeTurnos } from './tope-de-turnos.value-object';

export const TOPE_DE_TURNOS_REPOSITORY = Symbol('TOPE_DE_TURNOS_REPOSITORY');

/** Un tope guardado, con quién lo guardó y desde cuándo rige. */
export interface VersionDelTope extends TopeGuardado {
  guardadoEn: Date;
  guardadoPor: string;
}

/** Decide qué guardar a partir de la versión vigente: nada, un tope nuevo, o lanza un conflicto. */
export type DecidirTope = (
  actual: TopeGuardado | undefined,
) => TopeDeTurnos | undefined;

/** Puerto de las versiones del tope de turnos. Nunca se editan ni se borran: se agregan. */
export interface TopeDeTurnosRepository {
  /** La versión más reciente, o nada si nunca se guardó una. */
  vigente(): Promise<VersionDelTope | undefined>;

  /**
   * Un guardado a la vez: lee la vigente, decide y, si hay qué guardar, agrega la versión, todo
   * en una transacción. Devuelve si cambió y la versión que rige al terminar.
   */
  guardarSegun(
    decidir: DecidirTope,
    autor: { id: number; en: Date },
  ): Promise<{ cambio: boolean; vigente: VersionDelTope | undefined }>;
}
