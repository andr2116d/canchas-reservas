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

/** Cómo se recibe al cancelar una reserva: además, a los medios con que se pagó. */
export type FormaDeRecibir = FormaDeDevolucion | "A_SUS_MEDIOS";

/** Cuánto vuelve a cada medio. BILLETERA es el QR; con QR, en el local o con crédito no vuelve solo. */
export interface LineaASuMedio {
  medio: "TARJETA" | "YAPE" | "BILLETERA" | "EN_EL_LOCAL" | "CREDITO";
  monto: string;
  vuelveSolo: boolean;
}

/** Lo que pasa con un turno al cancelar: la regla según cuánto falta para su inicio. */
export interface TurnoDeLaPrevision {
  inicio: string;
  minutosDeAnticipacion: number;
  desdeHoras: number;
  porcentaje: number;
  /** Lo pagado de su parte del adelanto. */
  anticipo: string;
  devolucion: string;
  retenido: string;
}

/** Lo que pasaría al cancelar ahora una reserva, con la regla que guardó y lo que se pagó. */
export interface PrevisionDeCancelacion extends Omit<Compensacion, "formas"> {
  formas: FormaDeRecibir[];
  /** A los medios con que se pagó; null si ningún pago vuelve solo. */
  aSusMedios: LineaASuMedio[] | null;
  pagado: string;
  /** Cada turno, del primero al último: la regla se aplica hora por hora. */
  turnos: TurnoDeLaPrevision[];
}
