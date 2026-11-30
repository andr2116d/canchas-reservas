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
    motivo?: MotivoDeCancelacion;
  })[];
  pagos: {
    reserva: ReservaDelReporte;
    concepto: ConceptoDePago;
    centimos: number;
  }[];
  devoluciones: { reserva: ReservaDelReporte; centimos: number }[];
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
  for (const { precio, motivo, ...turno } of turnos) {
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
      aportar('saldo-por-cobrar', turno, precio);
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

function aportarMovimientos(
  { pagos, devoluciones }: FuentesDelDashboard,
  aportar: Aportar,
) {
  for (const { reserva, concepto, centimos } of pagos) {
    if (concepto === 'MATERIAL') {
      aportar('cargos-material', reserva, centimos);
    } else {
      aportar('ingreso-cobrado', reserva, centimos);
      aportar('saldo-por-cobrar', reserva, -centimos);
    }
  }
  for (const { reserva, centimos } of devoluciones) {
    aportar('ingreso-cobrado', reserva, -centimos);
    aportar('saldo-por-cobrar', reserva, centimos);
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
