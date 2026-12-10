import type { HorarioGuardado } from './guardado-del-horario';
import type { HorarioSemanal } from './horario-semanal';

export const HORARIO_REPOSITORY = Symbol('HORARIO_REPOSITORY');

/** Un horario guardado, con quién lo guardó y cuándo empezó a regir. */
export interface VersionDeHorario extends HorarioGuardado {
  guardadoEn: Date;
  guardadoPor: string;
}

/** Decide qué guardar a partir de la versión vigente: nada, un horario nuevo, o lanza un conflicto. */
export type DecidirHorario = (
  actual: HorarioGuardado | undefined,
) => HorarioSemanal | undefined;

/** Puerto de las versiones del horario. Nunca se editan ni se borran: se agregan. */
export interface HorarioRepository {
  /** La última versión agregada, o nada si nunca se definió. */
  vigente(): Promise<VersionDeHorario | undefined>;

  /** Versiones guardadas, de la más reciente a la más antigua. */
  historial(): Promise<VersionDeHorario[]>;

  /**
   * Un guardado a la vez: lee la vigente, decide y, si hay qué guardar, agrega la versión con los
   * códigos de las reservas que quedaron fuera y se respetan, todo en una transacción.
   */
  guardarSegun(
    decidir: DecidirHorario,
    autor: { id: number; en: Date },
    reservasFueraDeHorario: string[],
  ): Promise<{ cambio: boolean; vigente: VersionDeHorario | undefined }>;
}
