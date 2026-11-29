import type { DatosDelLocal } from './datos-del-local';

export const DATOS_DEL_LOCAL_REPOSITORY = Symbol('DATOS_DEL_LOCAL_REPOSITORY');

/** Una versión guardada de los datos del local, con quién la guardó y cuándo empezó a regir. */
export interface VersionDelLocal {
  id: number;
  datos: DatosDelLocal;
  guardadoEn: Date;
  guardadoPor: string;
}

/** Puerto de las versiones de los datos del local. Nunca se editan ni se borran: se agregan. */
export interface DatosDelLocalRepository {
  /** La versión más reciente, o nada si nunca se guardó. */
  vigente(): Promise<VersionDelLocal | undefined>;

  /** Una versión por su id, para mostrar los datos con que se registró algo. */
  version(id: number): Promise<VersionDelLocal | undefined>;

  /** Agrega una versión solo si algo cambia, sin duplicar con guardados simultáneos. */
  guardarSiCambia(
    datos: DatosDelLocal,
    guardadoPorId: number,
    guardadoEn: Date,
  ): Promise<{ cambio: boolean; version: VersionDelLocal }>;
}
