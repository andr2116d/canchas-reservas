import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../../compartido/aplicacion/reloj.port';
import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import {
  fechaEnLima,
  horaEnLima,
} from '../../../compartido/dominio/momento-en-lima';
import type { TipoDeCancha } from '../../../compartido/dominio/tipo-de-cancha';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import {
  canchaDeDestino,
  esReubicable,
  motivoDeReubicacion,
  turnoSigueEnPie,
} from '../dominio/reglas-de-la-reubicacion';
import {
  estadoALaVista,
  horaDeFin,
  NOMBRE_DEL_ESTADO,
} from '../dominio/reserva-a-la-vista';
import { ReservaNoEncontradaError } from '../dominio/reserva-no-encontrada.error';
import type {
  EstadoDeReserva,
  ReservaExpirada,
} from '../dominio/reserva.repository';
import {
  AVISOS_DE_RESERVA,
  type AvisosDeReserva,
} from './avisos-de-reserva.port';
import {
  CANCHAS_PARA_REUBICAR,
  type CanchaParaElTurno,
  type CanchasParaReubicar,
  type MotivoDeNoDisponible,
} from './canchas-para-reubicar.port';

export const REGISTRO_DE_REUBICACIONES = Symbol('REGISTRO_DE_REUBICACIONES');

export interface ReservaParaReubicar {
  codigo: string;
  titularId: number;
  estado: EstadoDeReserva;
  inicio: Date;
  fin: Date;
  venceEn: Date | null;
  cancha: { id: number; nombre: string; tipo: TipoDeCancha };
  cliente: string;
}

/** Lo que se guarda al pasar la reserva a otra cancha. */
export interface PedidoDeReubicacion {
  canchaId: number;
  motivo: string;
  reubicadaPorId: number;
  reubicadaEn: Date;
  /** El turno llega a la noche: la cancha de destino debe tener luz. */
  necesitaLuz: boolean;
}

export interface ReubicacionGuardada {
  codigo: string;
  titularId: number;
  canchaAnterior: string;
  canchaNueva: string;
  reubicadaEn: Date;
  /** Pendientes de pago que ya habían vencido y estorbaban en la cancha de destino. */
  vencidas: ReservaExpirada[];
}

export interface RegistroDeReubicaciones {
  buscar(codigo: string): Promise<ReservaParaReubicar | undefined>;
  /**
   * En una sola operación y con la reserva bloqueada: vuelve a comprobarla con `exigir`, revisa
   * que la cancha de destino siga sirviendo y libre, y le cambia la cancha dejando el motivo.
   * Si la base no deja ocupar el turno (otra reserva lo tomó), lanza un conflicto y nada cambia.
   */
  reubicar(
    codigo: string,
    pedido: PedidoDeReubicacion,
    exigir: (reserva: ReservaParaReubicar) => void,
  ): Promise<ReubicacionGuardada>;
}

/** La reserva que se va a pasar de cancha y las canchas del mismo tipo que sirven para su turno. */
export interface OpcionesDeReubicacion {
  reserva: {
    codigo: string;
    estado: EstadoDeReserva;
    cliente: string;
    cancha: string;
    fecha: string;
    desde: string;
    hasta: string;
  };
  canchas: { id: number; nombre: string; tieneIluminacion: boolean }[];
}

export interface ReubicacionRealizada {
  tipo: 'reubicada';
  codigo: string;
  canchaAnterior: string;
  canchaNueva: string;
  reubicadaEn: Date;
}

const TEXTO_DEL_MOTIVO: Record<
  MotivoDeNoDisponible,
  (nombre: string) => string
> = {
  OCUPADA: (nombre) =>
    `La ${nombre} ya se ocupó en ese horario. Elige otra cancha.`,
  EN_MANTENIMIENTO: (nombre) =>
    `La ${nombre} tiene un bloqueo de mantenimiento en ese horario. Elige otra cancha.`,
  SIN_LUZ: (nombre) =>
    `La ${nombre} no tiene luz y el turno llega a la noche. Elige otra cancha.`,
};

/** Solo una reserva que espera su turno o lo juega, y solo mientras el turno no termine. */
function exigirReubicable(reserva: ReservaParaReubicar, ahora: Date): void {
  const estado = estadoALaVista(reserva, ahora);
  if (!esReubicable(estado))
    throw new ConflictoError(
      `La reserva está ${NOMBRE_DEL_ESTADO[estado]}. Solo se reubica una reserva pendiente de pago, confirmada o en juego.`,
      {},
    );
  if (!turnoSigueEnPie(reserva.fin, ahora))
    throw new ConflictoError(
      'El turno ya terminó: ya no se puede reubicar la reserva.',
      {},
    );
}

function turnoDe(reserva: ReservaParaReubicar) {
  return {
    tipo: reserva.cancha.tipo,
    fecha: fechaEnLima(reserva.inicio),
    desde: horaEnLima(reserva.inicio),
    hasta: horaDeFin(reserva),
  };
}

/** Si la cancha elegida no sirve, dice por qué: así la reserva queda como estaba y se sabe la razón. */
function exigirCanchaLibre(
  canchas: CanchaParaElTurno[],
  elegida: number,
  actual: number,
): void {
  if (elegida === actual)
    throw new ConflictoError(
      'La reserva ya está en esa cancha. Elige otra.',
      {},
    );
  const cancha = canchas.find(({ id }) => id === elegida);
  if (!cancha)
    throw new ConflictoError(
      'Esa cancha no sirve para esta reserva: debe estar operativa y ser del mismo tipo.',
      {},
    );
  if (cancha.noDisponible)
    throw new ConflictoError(
      TEXTO_DEL_MOTIVO[cancha.noDisponible](cancha.nombre),
      {},
    );
}

/**
 * Recepción pasa una reserva afectada por una falla a otra cancha del mismo tipo, en la misma
 * fecha y horario. Solo cambia la cancha: el precio, lo pagado y el saldo se conservan.
 */
@Injectable()
export class ReubicarReservaUseCase {
  constructor(
    @Inject(REGISTRO_DE_REUBICACIONES)
    private readonly registro: RegistroDeReubicaciones,
    @Inject(CANCHAS_PARA_REUBICAR)
    private readonly canchas: CanchasParaReubicar,
    @Inject(AVISOS_DE_RESERVA) private readonly avisos: AvisosDeReserva,
    @Inject(RELOJ) private readonly reloj: Reloj,
  ) {}

  async consultar(codigo: string): Promise<OpcionesDeReubicacion> {
    const reserva = await this.buscar(codigo);
    const ahora = this.reloj.ahora();
    exigirReubicable(reserva, ahora);
    const { canchas } = await this.canchas.delTurno(turnoDe(reserva));
    const { fecha, desde, hasta } = turnoDe(reserva);
    return {
      reserva: {
        codigo: reserva.codigo,
        estado: estadoALaVista(reserva, ahora),
        cliente: reserva.cliente,
        cancha: reserva.cancha.nombre,
        fecha,
        desde,
        hasta,
      },
      canchas: canchas
        .filter(
          ({ id, noDisponible }) =>
            id !== reserva.cancha.id && noDisponible === null,
        )
        .map(({ id, nombre, tieneIluminacion }) => ({
          id,
          nombre,
          tieneIluminacion,
        })),
    };
  }

  async reubicar(
    codigo: string,
    usuarioId: number,
    datos: { canchaId?: number; motivo?: string },
  ): Promise<ReubicacionRealizada> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const { canchaId, motivo } = validarCampos({
      canchaId: () => canchaDeDestino(datos.canchaId),
      motivo: () => motivoDeReubicacion(datos.motivo),
    });
    const ahora = this.reloj.ahora();
    const reserva = await this.buscar(codigo);
    exigirReubicable(reserva, ahora);
    const { canchas, necesitaLuz } = await this.canchas.delTurno(
      turnoDe(reserva),
    );
    exigirCanchaLibre(canchas, canchaId, reserva.cancha.id);
    const { titularId, vencidas, ...hecha } = await this.registro.reubicar(
      codigo,
      {
        canchaId,
        motivo,
        reubicadaPorId: usuarioId,
        reubicadaEn: ahora,
        necesitaLuz,
      },
      (actual) => exigirReubicable(actual, ahora),
    );
    await this.avisos.reservaReubicada(codigo, titularId);
    await Promise.all(
      vencidas.map((otra) =>
        this.avisos.reservaVencida(otra.codigo, otra.titularId),
      ),
    );
    return { tipo: 'reubicada', ...hecha };
  }

  private async buscar(codigo: string): Promise<ReservaParaReubicar> {
    const reserva = esCodigoDeReserva(codigo)
      ? await this.registro.buscar(codigo)
      : undefined;
    if (!reserva) throw new ReservaNoEncontradaError();
    return reserva;
  }
}
