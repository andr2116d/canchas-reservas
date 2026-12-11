import type { DatosDelLocal } from './datos-del-local';
import type { DatosGuardados } from './guardado-de-los-datos';

export const DATOS_DEL_LOCAL_REPOSITORY = Symbol('DATOS_DEL_LOCAL_REPOSITORY');

/** Una versión guardada de los datos del local, con quién la guardó y cuándo empezó a regir. */
export interface VersionDelLocal extends DatosGuardados {
  guardadoEn: Date;
  guardadoPor: string;
}

/** Decide qué guardar a partir de la versión vigente: nada, datos nuevos, o lanza un conflicto. */
export type DecidirDatos = (
  actual: DatosGuardados | undefined,
) => DatosDelLocal | undefined;

/** Puerto de las versiones de los datos del local. Nunca se editan ni se borran: se agregan. */
export interface DatosDelLocalRepository {
  /** La última versión agregada, o nada si nunca se guardó. */
  vigente(): Promise<VersionDelLocal | undefined>;

  /** Una versión por su id, para mostrar los datos con que se registró algo. */
  version(id: number): Promise<VersionDelLocal | undefined>;

  /**
   * Un guardado a la vez: lee la vigente, decide y, si hay qué guardar, agrega la versión con los
   * campos que cambiaron respecto de ella, todo en una transacción.
   */
  guardarSegun(
    decidir: DecidirDatos,
    autor: { id: number; en: Date },
  ): Promise<{ cambio: boolean; vigente: VersionDelLocal | undefined }>;
}
