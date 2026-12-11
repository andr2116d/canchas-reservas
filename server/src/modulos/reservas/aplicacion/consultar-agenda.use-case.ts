import { saldoDeLaReserva, seCobraElSaldo } from '../dominio/cuentas-de-la-reserva';
import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  fechaEnLima,
  horaEnLima,
  momentoEnLima,
} from '../../../compartido/dominio/momento-en-lima';
import { limitesDeLlegada } from '../../adelanto/api-adelanto';
import { fechasConsultables } from '../../disponibilidad/api-disponibilidad';
import {
  type AccionDeLaAgenda,
  accionesPermitidas,
} from '../dominio/acciones-de-la-agenda';
import {
  type DatosDeLaAgenda,
  ESTADOS_DE_RESERVA,
  leerFiltroDeLaAgenda,
} from '../dominio/filtro-de-la-agenda';
import { llegoAntesDelTurno } from '../dominio/llegada-antes-del-turno';
import { sePuedeConsultarContinuacion } from '../dominio/continuacion-del-turno';
import { sinLlegar } from '../dominio/reglas-de-la-ausencia';
import { turnoSigueEnPie } from '../dominio/reglas-de-la-reubicacion';
import { estadoALaVista, horaDeFin } from '../dominio/reserva-a-la-vista';
import type { EstadoDeReserva } from '../dominio/reserva.repository';
import type {
  AgendaDelLocal,
  CanchaDeLaAgenda,
  ReservaDeLaAgenda,
} from './agenda-del-local.port';
import type { PagosDeReservas } from './pagos-de-reservas.port';

/** Un turno reservado tal como lo ve recepción, con lo que falta cobrar. */
export interface TurnoDeLaAgenda {
  codigo: string;
  estado: EstadoDeReserva;
  desde: string;
  hasta: string;
  cancha: CanchaDeLaAgenda;
  cliente: ReservaDeLaAgenda['cliente'];
  precio: string;
  adelanto: string;
  pagado: string;
  saldo: string;
  /** Sin saldo por cobrar. */
  pagada: boolean;
  /** Hasta cuándo retiene el turno sin pago; vacío si ya no espera pago. */
  venceEn: Date | null;
  /** Confirmada y ya pasó la tolerancia de llegada: recepción puede marcarla ausente. */
  sinLlegar: boolean;
  /** Hizo check-in antes de su hora: hasta el inicio se muestra que llegó, no que juega. */
  llegoEn: Date | null;
  acciones: AccionDeLaAgenda[];
  minutosPendienteDeCierre: number | null;
  cargoRechazado: string | null;
}

/** Las acciones que cada turno habilita en este momento, además de las que permite su estado. */
interface AccionesDisponibles {
  checkIn: boolean;
  gestionarMaterial: boolean;
  sinLlegar: boolean;
  corregirAusencia: boolean;
  quitarTurnos: boolean;
  continuarTurno: boolean;
  reubicar: boolean;
}

const DISPONIBLE: Record<
  AccionDeLaAgenda,
  (disponibles: AccionesDisponibles) => boolean
> = {
  CHECK_IN: ({ checkIn }) => checkIn,
  GESTIONAR_MATERIAL: ({ gestionarMaterial }) => gestionarMaterial,
  MARCAR_AUSENTE: ({ sinLlegar }) => sinLlegar,
  CORREGIR_AUSENCIA: ({ corregirAusencia }) => corregirAusencia,
  FINALIZAR: ({ gestionarMaterial }) => gestionarMaterial,
  CANCELAR: () => true,
  QUITAR_TURNOS: ({ quitarTurnos }) => quitarTurnos,
  CONTINUAR_TURNO: ({ continuarTurno }) => continuarTurno,
  REUBICAR: ({ reubicar }) => reubicar,
};

/** La agenda de un día, con la hora del server y cuándo vuelve a cambiar sola. */
export interface AgendaDelDia {
  fecha: string;
  hoy: string;
  ultimaFecha: string;
  ahora: Date;
  proximoCambio: Date | null;
  canchas: CanchaDeLaAgenda[];
  conteos: Record<EstadoDeReserva, number>;
  turnos: TurnoDeLaAgenda[];
}

const SIN_PAGOS = Monto.desdeCentimos(0);
const MS_POR_MINUTO = 60_000;

const porHoraYCancha = (a: ReservaDeLaAgenda, b: ReservaDeLaAgenda) =>
  a.inicio.getTime() - b.inicio.getTime() || a.cancha.id - b.cancha.id;

function contarPorEstado(turnos: TurnoDeLaAgenda[]) {
  const conteos = Object.fromEntries(
    ESTADOS_DE_RESERVA.map((estado) => [estado, 0]),
  ) as Record<EstadoDeReserva, number>;
  for (const { estado } of turnos) conteos[estado] += 1;
  return conteos;
}

function aTurno(
  reserva: ReservaDeLaAgenda,
  pagado: Monto,
  ahora: Date,
  disponibles: AccionesDisponibles,
): TurnoDeLaAgenda {
  const estado = estadoALaVista(reserva, ahora);
  const cobraSaldo = seCobraElSaldo(estado);
  const saldo = cobraSaldo ? saldoDeLaReserva(reserva.precio, pagado) : SIN_PAGOS;
  const llegoEn = llegoAntesDelTurno(reserva, ahora);
  return {
    codigo: reserva.codigo,
    estado,
    desde: horaEnLima(reserva.inicio),
    hasta: horaDeFin(reserva),
    cancha: reserva.cancha,
    cliente: reserva.cliente,
    precio: reserva.precio.enSoles(),
    adelanto: reserva.adelanto.enSoles(),
    pagado: pagado.enSoles(),
    saldo: saldo.enSoles(),
    pagada: cobraSaldo && saldo.centimos === 0,
    venceEn: estado === 'PENDIENTE_DE_PAGO' ? reserva.venceEn : null,
    sinLlegar: disponibles.sinLlegar,
    llegoEn,
    minutosPendienteDeCierre:
      estado === 'EN_JUEGO' &&
      disponibles.gestionarMaterial &&
      ahora >= reserva.fin
        ? Math.floor((ahora.getTime() - reserva.fin.getTime()) / MS_POR_MINUTO)
        : null,
    cargoRechazado: reserva.cargoRechazado ?? null,
    // Un turno que aún no empieza no se finaliza.
    acciones: accionesPermitidas(estado).filter(
      (accion) =>
        DISPONIBLE[accion](disponibles) && !(llegoEn && accion === 'FINALIZAR'),
    ),
  };
}

/**
 * Para una confirmada: el check-in va dentro de la ventana de llegada (o hasta el fin del turno
 * si administración corrigió una ausencia) y pasada la tolerancia queda «Sin llegar».
 */
function llegadaDe(reserva: ReservaDeLaAgenda, ahora: Date) {
  const { desde, hasta } = limitesDeLlegada(
    reserva.inicio,
    reserva.ventanaDeLlegada ?? undefined,
    reserva.inicioDelUltimoTurno,
  );
  const tardia = Boolean(reserva.ausenciaCorregida) && ahora < reserva.fin;
  return {
    desde,
    hasta,
    tardia,
    checkIn: ahora >= desde && (ahora <= hasta || tardia),
    sinLlegar: sinLlegar('CONFIRMADA', hasta, ahora),
  };
}

/**
 * Cuándo cambia sola la agenda por la llegada: al abrirse el check-in, al terminar la tolerancia
 * y al cerrarse el check-in tardío que permite una ausencia corregida.
 */
function cambiosDeLaLlegada(
  llegada: ReturnType<typeof llegadaDe>,
  fin: Date,
  ahora: Date,
  { checkInHoy, esHoy }: { checkInHoy: boolean; esHoy: boolean },
): number[] {
  const cambios: number[] = [];
  if (checkInHoy && ahora < llegada.desde)
    cambios.push(llegada.desde.getTime());
  if (esHoy && ahora <= llegada.hasta)
    cambios.push(llegada.hasta.getTime() + 1);
  if (checkInHoy && llegada.tardia && ahora > llegada.hasta)
    cambios.push(fin.getTime());
  return cambios;
}

function proximoCambioDeCierre(fin: Date, minutos: number | null) {
  return fin.getTime() + (minutos === null ? 0 : minutos + 1) * MS_POR_MINUTO;
}

/** Los turnos reservados de un día para recepción y administración, con filtros por cancha y estado. */
export class ConsultarAgendaUseCase {
  constructor(
    private readonly agenda: AgendaDelLocal,
    private readonly pagos: PagosDeReservas,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    datos: DatosDeLaAgenda,
    puedeHacerCheckIn = false,
    puedeCorregirAusencia = false,
  ): Promise<AgendaDelDia> {
    const ahora = this.reloj.ahora();
    const { hoy, ultimaFecha } = fechasConsultables(ahora);
    const canchas = await this.agenda.canchas();
    const filtro = leerFiltroDeLaAgenda(datos, {
      hoy,
      ultimaFecha,
      canchaIds: canchas.map((c) => c.id),
    });
    const { turnos, proximoCambio } = await this.turnosDe(
      filtro.fecha,
      ahora,
      { checkIn: puedeHacerCheckIn, corregirAusencia: puedeCorregirAusencia },
      filtro.canchaId,
    );
    return {
      fecha: filtro.fecha,
      hoy,
      ultimaFecha,
      ahora,
      proximoCambio,
      canchas,
      conteos: contarPorEstado(turnos),
      turnos: filtro.estado
        ? turnos.filter((t) => t.estado === filtro.estado)
        : turnos,
    };
  }

  private async turnosDe(
    fecha: string,
    ahora: Date,
    puede: { checkIn: boolean; corregirAusencia: boolean },
    canchaId?: number,
  ) {
    const reservas = (
      await this.agenda.reservasDelDia(
        momentoEnLima(fecha, '00:00'),
        momentoEnLima(fecha, '24:00'),
      )
    )
      .filter((r) => canchaId === undefined || r.cancha.id === canchaId)
      .sort(porHoraYCancha);
    const pagos = await this.pagos.pagadoPor(reservas.map((r) => r.id));
    const cambios: number[] = [];
    const esHoy = fecha === fechaEnLima(ahora);
    const contexto = { ahora, puede, dia: { checkInHoy: puede.checkIn && esHoy, esHoy } };
    const turnos = reservas.map((r) =>
      this.evaluarReserva(r, pagos.get(r.id) ?? SIN_PAGOS, contexto, cambios),
    );
    return {
      turnos,
      proximoCambio: cambios.length ? new Date(Math.min(...cambios)) : null,
    };
  }

  private evaluarReserva(
    reserva: ReservaDeLaAgenda,
    pagado: Monto,
    { ahora, puede, dia }: { ahora: Date; puede: { checkIn: boolean; corregirAusencia: boolean }; dia: { checkInHoy: boolean; esHoy: boolean } },
    cambios: number[],
  ) {
    const estado = estadoALaVista(reserva, ahora);
    const llegada = estado === 'CONFIRMADA' ? llegadaDe(reserva, ahora) : undefined;
    if (llegada) cambios.push(...cambiosDeLaLlegada(llegada, reserva.fin, ahora, dia));
    const reubicar = puede.checkIn && turnoSigueEnPie(reserva.fin, ahora);
    if (reubicar && accionesPermitidas(estado).includes('REUBICAR'))
      cambios.push(reserva.fin.getTime());
    const inicioDelUltimo = reserva.inicioDelUltimoTurno ?? reserva.inicio;
    const quitarTurnos =
      inicioDelUltimo.getTime() > reserva.inicio.getTime() &&
      inicioDelUltimo.getTime() > ahora.getTime();
    if (quitarTurnos && accionesPermitidas(estado).includes('QUITAR_TURNOS'))
      cambios.push(inicioDelUltimo.getTime());
    const turno = aTurno(reserva, pagado, ahora, {
      checkIn: dia.checkInHoy && Boolean(llegada?.checkIn),
      gestionarMaterial: puede.checkIn,
      sinLlegar: Boolean(llegada?.sinLlegar),
      corregirAusencia: puede.corregirAusencia && estado === 'AUSENTE',
      quitarTurnos,
      continuarTurno: puede.checkIn && sePuedeConsultarContinuacion(reserva, ahora),
      reubicar,
    });
    if (turno.venceEn) cambios.push(turno.venceEn.getTime());
    if (turno.llegoEn) cambios.push(reserva.inicio.getTime());
    if (puede.checkIn && estado === 'EN_JUEGO')
      cambios.push(proximoCambioDeCierre(reserva.fin, turno.minutosPendienteDeCierre));
    return turno;
  }
}
