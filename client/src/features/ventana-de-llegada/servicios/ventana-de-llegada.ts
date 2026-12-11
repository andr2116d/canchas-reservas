export interface LimitesDeLlegada {
  minutosAntes: number;
  minutosDespues: number;
}

export interface VersionDeLlegada extends LimitesDeLlegada {
  /** La versión sobre la que se edita el siguiente guardado. */
  version: number;
  guardadaEn: string;
  guardadaPor: string;
}

export interface VentanaConsultada {
  inicial: LimitesDeLlegada;
  vigente: VersionDeLlegada | null;
  historial: VersionDeLlegada[];
}
