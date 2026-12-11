/** Un rango guardado: desde cuántas horas antes rige, cuánto del anticipo devuelve y si ofrece crédito. */
export interface Rango {
  desdeHoras: number;
  porcentaje: number;
  ofreceCredito: boolean;
}

export interface VistaDeLaRegla {
  rangos: Rango[];
  /** La versión sobre la que se edita el siguiente guardado. */
  version: number;
  guardadaEn: string;
  guardadaPor: string;
}

/** La regla tal como la devuelve la API: la vigente, sus versiones y la propuesta para empezar. */
export interface ReglaConsultada {
  vigente?: VistaDeLaRegla;
  historial: VistaDeLaRegla[];
  propuesta: Rango[];
}

export type { Compensacion, FormaDeDevolucion } from "@/compartido/reservas/cancelacion";
