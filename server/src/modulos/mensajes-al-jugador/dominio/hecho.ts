/** Qué pasó con la reserva (o el reclamo) que se le cuenta al jugador. */
export type TipoDeHecho =
  | 'TURNO_SEPARADO'
  | 'PLAZO_POR_VENCER'
  | 'RESERVA_CONFIRMADA'
  | 'RECORDATORIO_DIA'
  | 'RECORDATORIO_HORAS'
  | 'CHECK_IN'
  | 'RESERVA_VENCIDA'
  | 'RESERVA_CANCELADA'
  | 'CANCELACION_PROPIA'
  | 'DEVOLUCION_REGISTRADA'
  | 'CREDITO_HABILITADO'
  | 'RESERVA_REUBICADA'
  | 'RESERVA_AFECTADA_POR_EMERGENCIA'
  | 'RESERVA_AUSENTE'
  | 'RECLAMO_RESPONDIDO';

export interface ReservaDelHecho {
  codigo: string;
  cancha: string;
  inicio: Date;
  venceEn: Date | null;
}

/** Un hecho por contar, con su clave única para no contarlo dos veces. */
export interface Hecho {
  clave: string;
  tipo: TipoDeHecho;
  titularId: number;
  /** El primer nombre del titular, para saludarlo. */
  nombre: string;
  reserva: ReservaDelHecho | null;
  /** Lo que no es de una reserva, como el número de la hoja de un reclamo. */
  detalle: string | null;
}
