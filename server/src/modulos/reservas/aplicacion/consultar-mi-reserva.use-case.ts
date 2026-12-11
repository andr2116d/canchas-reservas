import { Monto } from '../../../compartido/dominio/monto.value-object';
import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import {
  type EstadoDeCompensacion,
  estadoDeCompensacion,
  type FormaDeCompensacion,
  porEntregar,
} from '../../../compartido/dominio/estado-de-compensacion';
import {
  fechaEnLima,
  horaEnLima,
} from '../../../compartido/dominio/momento-en-lima';
import { limitesDeLlegada } from '../../adelanto/api-adelanto';
import {
  type PlazoDeCancelacion,
  ReglaDeCancelacion,
} from '../../cancelacion/api-cancelacion';
import {
  type AccionDelJugador,
  accionesDelJugador,
  rigeSuReglaDeCancelacion,
} from '../dominio/acciones-del-jugador';
import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import {
  cuentasDeLaAusencia,
  pagadoPorElTurno,
  saldoDeLaReserva,
  seCobraElSaldo,
} from '../dominio/cuentas-de-la-reserva';
import { estadoALaVista, horaDeFin } from '../dominio/reserva-a-la-vista';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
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
  /** Cada turno del bloque con su precio, su parte del adelanto y si fue liberado antes. */
  turnos?: {
    desde: string;
    hasta: string;
    precio: string;
    adelanto: string;
    liberado?: true;
  }[];
  /** Desde y hasta cuándo se hace el check-in, con la ventana que guardó la reserva. */
  llegada: { desde: Date; hasta: Date };
  adicionales: { nombre: string; precio: string }[];
  pagos: {
    concepto: PagoDeLaReserva['concepto'];
    monto: string;
    /** Solo si se pagó en efectivo con céntimos sueltos: lo que se redondeó a su favor. */
    redondeo?: string;
    metodo: PagoDeLaReserva['metodo'];
    fecha: Date;
  }[];
  pagado: string;
  /** Vacío si ya no se cobra: la reserva se canceló, venció o el titular no se presentó. */
  saldo: string | null;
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
  /** Si recepción la pasó a otra cancha por una falla del local: de cuál, desde cuándo y por qué. */
  reubicacion: {
    canchaAnterior: string;
    reubicadaEn: Date;
    motivo: string;
  } | null;
  /** Si se canceló: cuándo, lo retenido y lo que se devuelve, que atiende recepción. */
  cancelacion: {
    canceladaEn: Date;
    retenido: string;
    compensacion: {
      forma: FormaDeCompensacion;
      importe: string;
      /** Lo ya entregado en dinero y lo que falta entregar. */
      entregado: string;
      pendiente: string;
      estado: EstadoDeCompensacion;
    } | null;
  } | null;
  acciones: AccionDelJugador[];
  soloConsulta?: boolean;
}

/** La reserva de su titular; la de otra persona responde como si no existiera. */
export class ConsultarMiReservaUseCase {
  constructor(
    private readonly reservas: Pick<ReservaRepository, 'delTitular'>,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(titularId: number, codigo: string): Promise<VistaDeMiReserva> {
    const reserva = esCodigoDeReserva(codigo)
      ? await this.reservas.delTitular(titularId, codigo, true)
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
      ...(reserva.soloConsulta ? { soloConsulta: true } : {}),
      estado,
      venceEn: reserva.canal === 'RECEPCION' ? null : reserva.venceEn,
      ahora,
      proximoCambio: primerCambio(reserva, estado, plazos, ahora),
      plazos,
      llegada: limitesDeLlegada(
        reserva.inicio,
        reserva.ventanaDeLlegada ?? undefined,
        reserva.turnos?.at(-1)?.inicio,
      ),
      ...lasCuentas(reserva, estado),
      reubicacion: reserva.reubicacion,
      cancelacion: laCancelacion(reserva.cancelacion),
      acciones: reserva.soloConsulta
        ? []
        : accionesDelJugador({ ...reserva, estado }, ahora),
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
    ...(reserva.turnos &&
      reserva.turnos.length > 0 && {
        turnos: reserva.turnos.map(({ inicio, fin, precio, adelanto, liberado }) => ({
          desde: horaEnLima(inicio),
          hasta: horaDeFin({ inicio, fin }),
          precio: precio.enSoles(),
          adelanto: adelanto.enSoles(),
          ...(liberado && { liberado: true as const }),
        })),
      }),
    adicionales: reserva.adicionales.map(({ nombre, precio }) => ({
      nombre,
      precio: precio.enSoles(),
    })),
  };
}

/** Lo pagado por el turno (el material va aparte), el saldo, el cargo y, si no llegó, la ausencia. */
function lasCuentas(reserva: ReservaGuardada, estado: EstadoDeReserva) {
  const bruto = pagadoPorElTurno(reserva.pagos);
  const descuento = reserva.descuentoDeRecortes?.centimos ?? 0;
  const pagado = Monto.desdeCentimos(Math.max(bruto.centimos - descuento, 0));
  const ausencia =
    estado === 'AUSENTE'
      ? cuentasDeLaAusencia({ adelanto: reserva.adelanto, pagado })
      : null;
  return {
    pagos: reserva.pagos.map(
      ({ concepto, monto, redondeo, metodo, registradoEn }) => ({
        concepto,
        monto: monto.enSoles(),
        ...(redondeo?.centimos && { redondeo: redondeo.enSoles() }),
        metodo,
        fecha: registradoEn,
      }),
    ),
    pagado: pagado.enSoles(),
    saldo: seCobraElSaldo(estado)
      ? saldoDeLaReserva(reserva.precio, pagado).enSoles()
      : null,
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
  const { devolucionEnDinero, devolucionEnCredito } = cancelacion;
  const forma: FormaDeCompensacion =
    devolucionEnCredito.centimos > 0 ? 'CREDITO' : 'DINERO';
  const importe =
    forma === 'CREDITO' ? devolucionEnCredito : devolucionEnDinero;
  return {
    canceladaEn: cancelacion.canceladaEn,
    retenido: cancelacion.retenido.enSoles(),
    devueltoASusMedios: cancelacion.devolucionPorLaPasarela.enSoles(),
    devueltoAlCredito: cancelacion.devolucionAlCredito.enSoles(),
    compensacion:
      importe.centimos > 0
        ? {
            forma,
            importe: importe.enSoles(),
            entregado: cancelacion.entregado.enSoles(),
            pendiente: porEntregar({
              importe,
              entregado: cancelacion.entregado,
            }).enSoles(),
            estado: estadoDeCompensacion({ ...cancelacion, forma, importe }),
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
