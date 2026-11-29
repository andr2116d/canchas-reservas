/** Cómo se recibe lo que se devuelve: dinero o crédito para otra reserva. */
export type FormaDeDevolucion = "DINERO" | "CREDITO";

/** Lo que recibe el jugador al cancelar, según el server: el mismo cálculo en el simulador y en la reserva. */
export interface Compensacion {
  desdeHoras: number;
  porcentaje: number;
  /** Cómo puede recibir lo que se devuelve; vacío si no hay nada que devolver. */
  formas: FormaDeDevolucion[];
  devolucionDelAnticipo: string;
  retenido: string;
  excedente: string;
  totalADevolver: string;
}

/** En qué va una compensación: pendiente, entregada en parte o entregada (dinero), o crédito habilitado. */
export type EstadoDeCompensacion = "PENDIENTE" | "PARCIAL" | "ENTREGADA" | "HABILITADO";

/** Lo que pasaría al cancelar ahora una reserva, con la regla que guardó y lo que se pagó. */
export interface PrevisionDeCancelacion extends Compensacion {
  pagado: string;
}
