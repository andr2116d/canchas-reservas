import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  fechaEnLima,
  horaEnLima,
} from '../../../compartido/dominio/momento-en-lima';
import {
  type PlazoDeCancelacion,
  ReglaDeCancelacion,
} from '../../cancelacion/api-cancelacion';
import {
  type AccionDelJugador,
  accionesDelJugador,
  rigeSuReglaDeCancelacion,
} from '../dominio/acciones-del-jugador';
import { esCodigoDeReserva } from '../dominio/codigo-de-reserva';
import {
  cuentasDeLaAusencia,
  saldoDeLaReserva,
} from '../dominio/cuentas-de-la-reserva';
import { estadoALaVista, horaDeFin } from '../dominio/reserva-a-la-vista';
import { ReservaNoEncontradaError } from '../dominio/reserva-no-encontrada.error';
import type {
  CancelacionGuardada,
  CargoPorMaterialGuardado,
  EstadoDeReserva,
  PagoDeLaReserva,
  ReservaGuardada,
  ReservaRepository,
} from '../dominio/reserva.repository';

/** Cómo ve el titular un cargo por material: por pagar, no aceptado o pagado. */
export type EstadoDelCargo = 'POR_PAGAR' | 'NO_ACEPTADO' | 'PAGADO';

/** Una reserva como la ve su titular, con la hora del server para medir cuánto falta. */
export interface VistaDeMiReserva {
  codigo: string;
  estado: EstadoDeReserva;
  cancha: ReservaGuardada['cancha'];
  fecha: string;
  desde: string;
  hasta: string;
  inicio: Date;
  precio: string;
  adelanto: string;
  porcentajeDeAdelanto: number;
  venceEn: Date | null;
  ahora: Date;
  /** Cuándo cambia sola lo que se ve: un vencimiento, un plazo, el inicio o el fin del turno. */
  proximoCambio: Date | null;
  plazos: PlazoDeCancelacion[];
  adicionales: { nombre: string; precio: string }[];
  pagos: {
    concepto: PagoDeLaReserva['concepto'];
    monto: string;
    metodo: PagoDeLaReserva['metodo'];
    fecha: Date;
  }[];
  pagado: string;
  saldo: string;
  cargoPorMaterial: {
    total: string;
    estado: EstadoDelCargo;
    materiales: {
      nombre: string;
      unidades: number;
      precioPorUnidad: string;
      subtotal: string;
    }[];
  } | null;
  ausencia: { retenido: string; porDevolver: string } | null;
  /** Si se canceló: cuándo, lo retenido y lo que se devuelve, que atiende recepción. */
  cancelacion: {
    canceladaEn: Date;
    retenido: string;
    compensacion: {
      forma: 'DINERO' | 'CREDITO';
      importe: string;
      estado: 'PENDIENTE';
    } | null;
  } | null;
  acciones: AccionDelJugador[];
}

/** La reserva de su titular; la de otra persona responde como si no existiera. */
export class ConsultarMiReservaUseCase {
  constructor(
    private readonly reservas: Pick<ReservaRepository, 'delTitular'>,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(titularId: number, codigo: string): Promise<VistaDeMiReserva> {
    const reserva = esCodigoDeReserva(codigo)
      ? await this.reservas.delTitular(titularId, codigo)
      : undefined;
    if (!reserva) throw new ReservaNoEncontradaError();
    const ahora = this.reloj.ahora();
    const estado = estadoALaVista(reserva, ahora);
    const plazos = rigeSuReglaDeCancelacion(estado)
      ? ReglaDeCancelacion.restaurar(reserva.rangos).plazosPara(
          reserva.inicio,
          ahora,
        )
      : [];
    return {
      ...elTurno(reserva),
      estado,
      venceEn: reserva.canal === 'RECEPCION' ? null : reserva.venceEn,
      ahora,
      proximoCambio: primerCambio(reserva, estado, plazos, ahora),
      plazos,
      ...lasCuentas(reserva, estado),
      cancelacion: laCancelacion(reserva.cancelacion),
      acciones: accionesDelJugador({ ...reserva, estado }, ahora),
    };
  }
}

function primerCambio(
  reserva: ReservaGuardada,
  estado: EstadoDeReserva,
  plazos: PlazoDeCancelacion[],
  ahora: Date,
): Date | null {
  const vence =
    estado === 'PENDIENTE_DE_PAGO' && reserva.venceEn ? [reserva.venceEn] : [];
  const futuros = [
    ...vence,
    ...plazos.map(({ hasta }) => hasta),
    reserva.inicio,
    reserva.fin,
  ]
    .map((momento) => momento.getTime())
    .filter((momento) => momento > ahora.getTime());
  return futuros.length > 0 ? new Date(Math.min(...futuros)) : null;
}

function elTurno(reserva: ReservaGuardada) {
  return {
    codigo: reserva.codigo,
    cancha: reserva.cancha,
    fecha: fechaEnLima(reserva.inicio),
    desde: horaEnLima(reserva.inicio),
    hasta: horaDeFin(reserva),
    inicio: reserva.inicio,
    precio: reserva.precio.enSoles(),
    adelanto: reserva.adelanto.enSoles(),
    porcentajeDeAdelanto: reserva.porcentajeDeAdelanto,
    adicionales: reserva.adicionales.map(({ nombre, precio }) => ({
      nombre,
      precio: precio.enSoles(),
    })),
  };
}

/** Lo pagado por el turno (el material va aparte), el saldo, el cargo y, si no llegó, la ausencia. */
function lasCuentas(reserva: ReservaGuardada, estado: EstadoDeReserva) {
  const centimos = reserva.pagos
    .filter(({ concepto }) => concepto !== 'MATERIAL')
    .reduce((suma, { monto }) => suma + monto.centimos, 0);
  const pagado = Monto.desdeCentimos(centimos);
  const ausencia =
    estado === 'AUSENTE'
      ? cuentasDeLaAusencia({ adelanto: reserva.adelanto, pagado })
      : null;
  return {
    pagos: reserva.pagos.map(({ concepto, monto, metodo, registradoEn }) => ({
      concepto,
      monto: monto.enSoles(),
      metodo,
      fecha: registradoEn,
    })),
    pagado: pagado.enSoles(),
    saldo: saldoDeLaReserva(reserva.precio, pagado).enSoles(),
    cargoPorMaterial: elCargo(reserva.cargoPorMaterial),
    ausencia: ausencia && {
      retenido: ausencia.retenido.enSoles(),
      porDevolver: ausencia.porDevolver.enSoles(),
    },
  };
}

/** Lo devuelto queda pendiente hasta que recepción lo entregue o lo acredite. */
function laCancelacion(cancelacion: CancelacionGuardada | null) {
  if (!cancelacion) return null;
  const { canceladaEn, devolucionEnDinero, devolucionEnCredito, retenido } =
    cancelacion;
  const enCredito = devolucionEnCredito.centimos > 0;
  const importe = enCredito ? devolucionEnCredito : devolucionEnDinero;
  return {
    canceladaEn,
    retenido: retenido.enSoles(),
    compensacion:
      importe.centimos > 0
        ? {
            forma: enCredito ? ('CREDITO' as const) : ('DINERO' as const),
            importe: importe.enSoles(),
            estado: 'PENDIENTE' as const,
          }
        : null,
  };
}

function estadoDelCargo({
  estado,
  decision,
}: CargoPorMaterialGuardado): EstadoDelCargo {
  if (estado === 'COBRADO') return 'PAGADO';
  return decision === 'RECHAZADO' ? 'NO_ACEPTADO' : 'POR_PAGAR';
}

function elCargo(cargo: CargoPorMaterialGuardado | null) {
  if (!cargo || cargo.total.centimos === 0) return null;
  return {
    total: cargo.total.enSoles(),
    estado: estadoDelCargo(cargo),
    materiales: cargo.materiales.map((material) => ({
      nombre: material.nombre,
      unidades: material.unidadesConCargo,
      precioPorUnidad: material.precioPorUnidad.enSoles(),
      subtotal: material.subtotal.enSoles(),
    })),
  };
}
