import type {
  Cobro,
  CobroSolicitado,
  MetodoDePago,
} from '../../../compartido/dominio/cobro';
import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import type { Monto } from '../../../compartido/dominio/monto.value-object';
import type {
  CompensacionDelTurno,
  FormaDeDevolucion,
  RangoDeCancelacion,
} from '../../cancelacion/api-cancelacion';
import type { FormaDeRecibir } from './cancelacion-del-jugador';
import type {
  DevolucionPorLaPasarela,
  LineaASuMedio,
  PagoDelTurno,
} from './devolucion-a-sus-medios';
import type { EstadoDeReserva } from './reserva.repository';

export interface TurnoDeLaReserva {
  inicio: Date;
  fin: Date;
  precio: Monto;
  adelanto: Monto;
}

export interface ReservaParaRecortar {
  codigo: string;
  estado: EstadoDeReserva;
  venceEn: Date | null;
  titular: { id: number; identidadValidada: boolean; tieneDocumento?: boolean };
  cliente: string;
  cancha: string;
  /** Lo pagado aplicable a los turnos actuales (descontando retenciones y devoluciones de recortes previos). */
  pagado: Monto;
  /** Pagos con saldo aún disponible para devolver por la pasarela. */
  pagos: PagoDelTurno[];
  rangos: RangoDeCancelacion[];
  turnos: TurnoDeLaReserva[];
}

export interface TurnoDePrevision {
  inicio: Date;
  fin: Date;
  precio: string;
  adelanto: string;
  sinEmpezar: boolean;
}

export interface PrevisionDeRecorte {
  cantidad: number;
  precioAnterior: string;
  precioNuevo: string;
  adelantoAnterior: string;
  adelantoNuevo: string;
  pagadoAntes: string;
  retenido: string;
  aDevolver: string;
  aCobrarAhora: string;
  saldoRestante: string;
  formas: FormaDeRecibir[];
  aSusMedios: LineaASuMedio[] | null;
  turnosRestantes: TurnoDePrevision[];
  turnosQuitados: (CompensacionDelTurno & {
    fin: Date;
    precio: string;
    adelanto: string;
  })[];
}

export interface EntregaDeDevolucionSolicitada {
  metodo?: MetodoDePago;
  numeroOperacion?: string;
}

export interface PedidoDeRecorte {
  cantidad: number;
  totalADevolver: string;
  retenido: string;
  forma?: FormaDeRecibir;
  restoEn?: FormaDeDevolucion;
  cobro?: CobroSolicitado;
  entregaEnElActo?: EntregaDeDevolucionSolicitada;
}

export interface TurnoRecortadoDecidido {
  inicio: Date;
  fin: Date;
  precio: Monto;
  adelanto: Monto;
  minutosDeAnticipacion: number;
  desdeHoras: number;
  porcentaje: number;
  anticipo: Monto;
  devuelto: Monto;
  retenido: Monto;
}

export interface DecisionDeRecorte {
  finAnterior: Date;
  finNuevo: Date;
  precioAnterior: Monto;
  precioNuevo: Monto;
  adelantoAnterior: Monto;
  adelantoNuevo: Monto;
  pagadoAntes: Monto;
  retenido: Monto;
  devolucionEnDinero: Monto;
  devolucionEnCredito: Monto;
  /** Lo pagado con crédito, que vuelve solo al crédito. */
  devolucionAlCredito: Monto;
  devolucionPorLaPasarela: Monto;
  devolucionesPorLaPasarela: DevolucionPorLaPasarela[];
  cobro: Cobro | null;
  entregaEnElActo: Cobro | null;
  turnosQuitados: TurnoRecortadoDecidido[];
}

/** Los montos o las horas disponibles cambiaron mientras recepción confirmaba. */
export class RecorteCambioError extends ConflictoError {
  constructor(prevision: PrevisionDeRecorte) {
    super(
      'Los montos del recorte cambiaron. Revisa los valores nuevos y confirma otra vez.',
      {},
      { prevision },
    );
  }
}
