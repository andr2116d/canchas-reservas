import type { VentanaGuardada } from './guardado-de-la-ventana';
import type { VentanaDeLlegada } from './ventana-de-llegada';

export const VENTANAS_DE_LLEGADA = Symbol('VENTANAS_DE_LLEGADA');

/** Una versión guardada de la ventana de llegada, con quién, cuándo y su número de versión. */
export interface VersionDeVentana extends VentanaDeLlegada {
  version: number;
  guardadaEn: Date;
  guardadaPor: string;
}

/** Decide qué guardar a partir de la versión vigente: nada, una ventana nueva, o lanza un conflicto. */
export type DecidirVentana = (
  actual: VentanaGuardada | undefined,
) => VentanaDeLlegada | undefined;

/** Versiones de la ventana de llegada: la última agregada rige para las reservas nuevas. */
export interface VentanasDeLlegada {
  /** De la más reciente a la más antigua. */
  historial(): Promise<VersionDeVentana[]>;
  /**
   * Un guardado a la vez: lee la vigente, decide y, si hay qué guardar, agrega la versión, todo
   * en una transacción. Responde si la guardó.
   */
  guardarSegun(
    decidir: DecidirVentana,
    autor: { id: number; en: Date },
  ): Promise<boolean>;
}
