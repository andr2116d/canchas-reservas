import type {
  ConceptoDePago,
  EstadoDeReserva,
  MotivoDeCancelacion,
} from '../../../generated/prisma/enums';

export const INDICADORES = [
  'turnos-programados',
  'horas-vendidas',
  'cancelados-cliente',
  'cancelados-local',
  'turnos-expirados',
  'ingreso-proyectado',
  'ingreso-cobrado',
  'saldo-por-cobrar',
  'cargos-material',
  'redondeo-a-favor',
] as const;

export type Indicador = (typeof INDICADORES)[number];

export interface ReservaDelReporte {
  codigo: string;
  inicio: Date;
  fin: Date;
  cancha: string;
  estado: EstadoDeReserva;
}

export interface FuentesDelDashboard {
  turnos: (ReservaDelReporte & {
    precio: number;
    pagado: number;
    motivo?: MotivoDeCancelacion;
  })[];
  /** `centimos` es lo que cuenta para la reserva; `redondeo`, lo que no pasó por la caja. */
  pagos: {
    reserva: ReservaDelReporte;
    concepto: ConceptoDePago;
    centimos: number;
    redondeo?: number;
  }[];
  devoluciones: {
    reserva: ReservaDelReporte;
    centimos: number;
    redondeo?: number;
  }[];
}

const PROYECTADAS: readonly EstadoDeReserva[] = [
  'CONFIRMADA',
  'EN_JUEGO',
  'FINALIZADA',
];
const VENDIDAS: readonly EstadoDeReserva[] = [...PROYECTADAS, 'AUSENTE'];
const PROGRAMADAS: readonly EstadoDeReserva[] = [
  ...VENDIDAS,
  'PENDIENTE_DE_PAGO',
  'PENDIENTE_DE_VALIDACION',
];
const MILISEGUNDOS_POR_MINUTO = 60_000;

type Aportar = (
  indicador: Indicador,
  reserva: ReservaDelReporte,
  valor: number,
) => void;
type Fila = ReservaDelReporte & { aporte: number };

function aportarTurnos(
  turnos: FuentesDelDashboard['turnos'],
  aportar: Aportar,
) {
  for (const { precio, pagado, motivo, ...turno } of turnos) {
    if (PROGRAMADAS.includes(turno.estado))
      aportar('turnos-programados', turno, 1);
    if (VENDIDAS.includes(turno.estado)) {
      const minutos =
        (turno.fin.getTime() - turno.inicio.getTime()) /
        MILISEGUNDOS_POR_MINUTO;
      aportar('horas-vendidas', turno, minutos);
    }
    if (PROYECTADAS.includes(turno.estado)) {
      aportar('ingreso-proyectado', turno, precio);
      const saldo = Math.max(0, precio - pagado);
      if (saldo > 0) aportar('saldo-por-cobrar', turno, saldo);
    }
    if (turno.estado === 'EXPIRADA') aportar('turnos-expirados', turno, 1);
    if (turno.estado === 'CANCELADA' && motivo) {
      aportar(
        motivo === 'FALLA_DEL_LOCAL'
          ? 'cancelados-local'
          : 'cancelados-cliente',
        turno,
        1,
      );
    }
  }
}

/**
 * Lo cobrado es el dinero que entró, menos el que salió. El redondeo en efectivo a favor del
 * cliente (lo que no se cobró y lo que se entregó de más) va aparte.
 */
function aportarMovimientos(
  { pagos, devoluciones }: FuentesDelDashboard,
  aportar: Aportar,
) {
  for (const { reserva, concepto, centimos, redondeo = 0 } of pagos) {
    const indicador =
      concepto === 'MATERIAL' ? 'cargos-material' : 'ingreso-cobrado';
    aportar(indicador, reserva, centimos - redondeo);
    if (redondeo > 0) aportar('redondeo-a-favor', reserva, redondeo);
  }
  for (const { reserva, centimos, redondeo = 0 } of devoluciones) {
    aportar('ingreso-cobrado', reserva, -(centimos + redondeo));
    if (redondeo > 0) aportar('redondeo-a-favor', reserva, redondeo);
  }
}

/** Duraciones en minutos e importes en céntimos; cada aporte del detalle suma al indicador. */
export function calcularDashboard(
  fuentes: FuentesDelDashboard,
  indicador?: Indicador,
) {
  const totales = Object.fromEntries(
    INDICADORES.map((clave) => [clave, 0]),
  ) as Record<Indicador, number>;
  const filas = new Map<string, Fila>();
  const aportar: Aportar = (clave, reserva, valor) => {
    totales[clave] += valor;
    if (clave !== indicador) return;
    const fila = filas.get(reserva.codigo);
    if (fila) fila.aporte += valor;
    else filas.set(reserva.codigo, { ...reserva, aporte: valor });
  };
  aportarTurnos(fuentes.turnos, aportar);
  aportarMovimientos(fuentes, aportar);
  const reservas = [...filas.values()].sort(
    (a, b) =>
      a.inicio.getTime() - b.inicio.getTime() ||
      a.codigo.localeCompare(b.codigo),
  );
  return { totales, detalle: indicador ? { indicador, reservas } : null };
}
