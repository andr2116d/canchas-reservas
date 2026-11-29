import type { VentanaDeLlegada } from './ventana-de-llegada';

export const VENTANAS_DE_LLEGADA = Symbol('VENTANAS_DE_LLEGADA');

/** Una versión guardada de la ventana de llegada, con quién y cuándo. */
export interface VersionDeVentana extends VentanaDeLlegada {
  guardadaEn: Date;
  guardadaPor: string;
}

/** Versiones de la ventana de llegada: la más reciente es la que rige para las reservas nuevas. */
export interface VentanasDeLlegada {
  /** De la más reciente a la más antigua. */
  historial(): Promise<VersionDeVentana[]>;
  /** Guarda una versión si cambia algo; responde si la guardó. */
  guardar(
    ventana: VentanaDeLlegada,
    guardadoPorId: number,
    guardadoEn: Date,
  ): Promise<boolean>;
}
