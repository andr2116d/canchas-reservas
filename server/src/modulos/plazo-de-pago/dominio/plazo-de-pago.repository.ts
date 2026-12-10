import type { PlazoGuardado } from './guardado-del-plazo';
import type { MinutosParaPagar } from './minutos-para-pagar.value-object';

export const PLAZO_DE_PAGO_REPOSITORY = Symbol('PLAZO_DE_PAGO_REPOSITORY');

/** Mientras administración no guarde un plazo, rige este. */
export const MINUTOS_POR_DEFECTO = 15;

/** Un plazo guardado, con quién lo guardó y cuándo empezó a regir. */
export interface VersionDelPlazo extends PlazoGuardado {
  guardadoEn: Date;
  guardadoPor: string;
}

/** Decide qué guardar a partir de la versión vigente: nada, un plazo nuevo, o lanza un conflicto. */
export type DecidirPlazo = (
  actual: PlazoGuardado | undefined,
) => MinutosParaPagar | undefined;

/** Puerto de las versiones del plazo para pagar. Nunca se editan ni se borran: se agregan. */
export interface PlazoDePagoRepository {
  /** La última versión guardada, o nada si nunca se definió. */
  vigente(): Promise<VersionDelPlazo | undefined>;

  /** Versiones guardadas, de la más reciente a la más antigua. */
  historial(): Promise<VersionDelPlazo[]>;

  /**
   * Un guardado a la vez: lee la vigente, decide y, si hay qué guardar, agrega la versión, todo
   * en una transacción. Devuelve si cambió y la versión que rige al terminar.
   */
  guardarSegun(
    decidir: DecidirPlazo,
    autor: { id: number; en: Date },
  ): Promise<{ cambio: boolean; vigente: VersionDelPlazo | undefined }>;
}
