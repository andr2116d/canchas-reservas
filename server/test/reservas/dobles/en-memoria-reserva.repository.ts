import { ocupaElTurno } from '../../../src/compartido/dominio/reserva-que-ocupa';
import { CodigoRepetidoError } from '../../../src/modulos/reservas/dominio/codigo-repetido.error';
import { LimiteDePendientesError } from '../../../src/modulos/reservas/dominio/limite-de-pendientes.error';
import { TurnosPendientesError } from '../../../src/modulos/reservas/dominio/turnos-pendientes.error';
import type {
  LimitesDePendientes,
  EstadoDeReserva,
  CancelacionGuardada,
  CargoPorMaterialGuardado,
  PagoDeLaReserva,
  ReubicacionGuardada,
  ReservaExpirada,
  ReservaGuardada,
  ReservaNueva,
  ReservaRepository,
} from '../../../src/modulos/reservas/dominio/reserva.repository';
import { TurnoNoDisponibleError } from '../../../src/modulos/reservas/dominio/turno-no-disponible.error';
import type { VentanaDeLlegada } from '../../../src/modulos/adelanto/api-adelanto';

type ReservaEnMemoria = ReservaNueva & {
  estado: EstadoDeReserva;
  expiradaEn?: Date;
  pagos?: PagoDeLaReserva[];
  cargoPorMaterial?: CargoPorMaterialGuardado;
  cancelacion?: CancelacionGuardada;
  reubicacion?: ReubicacionGuardada;
  ventanaDeLlegada?: VentanaDeLlegada | null;
};

const vencida = (reserva: ReservaEnMemoria, ahora: Date) =>
  reserva.estado === 'PENDIENTE_DE_PAGO' &&
  reserva.venceEn !== null &&
  reserva.venceEn <= ahora;

const cruzan = (a: ReservaNueva, b: ReservaNueva) =>
  a.canchaId === b.canchaId && a.inicio < b.fin && b.inicio < a.fin;

/** Reservas en memoria con las mismas reglas que la base: sin cruces y con máximo de pendientes. */
export class EnMemoriaReservaRepository implements ReservaRepository {
  readonly reservas: ReservaEnMemoria[] = [];

  /** Para simular lo que pasa al guardar, como que otra persona gane el turno. */
  alGuardar: () => void = () => undefined;

  crearInvitada(): never { throw new Error("La reserva invitada se prueba contra PostgreSQL."); }

  crear(
    reserva: ReservaNueva,
    limites: LimitesDePendientes,
  ): Promise<ReservaExpirada[]> {
    try {
      this.alGuardar();
    } catch (error) {
      return Promise.reject(error as Error);
    }
    if (this.reservas.some((otra) => otra.codigo === reserva.codigo))
      return Promise.reject(new CodigoRepetidoError());
    // Como la base: expira las vencidas del titular y las que chocan con el turno.
    const expiradas = this.expirar(
      (otra) =>
        vencida(otra, reserva.creadaEn) &&
        (otra.titularId === reserva.titularId || cruzan(otra, reserva)),
      reserva.creadaEn,
    );
    const vigentes = this.reservas.filter((otra) => ocupaElTurno(otra.estado));
    const pendientes = vigentes.filter(
      (otra) =>
        otra.titularId === reserva.titularId &&
        otra.estado === 'PENDIENTE_DE_PAGO',
    );
    if (!reserva.cobro && pendientes.length >= limites.reservas)
      return Promise.reject(new LimiteDePendientesError(limites.reservas));
    const enEspera = pendientes.reduce((suma, r) => suma + r.turnos.length, 0);
    if (
      !reserva.cobro &&
      limites.turnos !== undefined &&
      enEspera + reserva.turnos.length > limites.turnos
    )
      return Promise.reject(
        new TurnosPendientesError(limites.turnos, enEspera),
      );
    if (vigentes.some((otra) => cruzan(otra, reserva)))
      return Promise.reject(new TurnoNoDisponibleError());
    this.reservas.push({
      ...reserva,
      estado: reserva.cobro ? 'CONFIRMADA' : 'PENDIENTE_DE_PAGO',
    });
    return Promise.resolve(expiradas);
  }

  expirarVencidas(ahora: Date): Promise<ReservaExpirada[]> {
    return Promise.resolve(
      this.expirar((reserva) => vencida(reserva, ahora), ahora),
    );
  }

  delTitular(
    titularId: number,
    codigo: string,
  ): Promise<ReservaGuardada | undefined> {
    const reserva = this.reservas.find(
      (r) => r.codigo === codigo && r.titularId === titularId,
    );
    if (!reserva) return Promise.resolve(undefined);
    return Promise.resolve({
      ...reserva,
      cancha: { nombre: 'Cancha 1', tipo: 'FUTBOL_5', tieneIluminacion: true },
      rangos: [{ desdeHoras: 0, porcentaje: 100, ofreceCredito: false }],
      adicionales: [],
      pagos: reserva.pagos ?? [],
      cargoPorMaterial: reserva.cargoPorMaterial ?? null,
      cancelacion: reserva.cancelacion ?? null,
      reubicacion: reserva.reubicacion ?? null,
    });
  }

  private expirar(
    debeExpirar: (reserva: ReservaEnMemoria) => boolean,
    ahora: Date,
  ): ReservaExpirada[] {
    return this.reservas.filter(debeExpirar).map((reserva) => {
      reserva.estado = 'EXPIRADA';
      reserva.expiradaEn = ahora;
      return { codigo: reserva.codigo, titularId: reserva.titularId };
    });
  }
}
