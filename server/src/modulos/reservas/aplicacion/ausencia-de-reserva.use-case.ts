import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../../compartido/aplicacion/reloj.port';
import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import type { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  fechaEnLima,
  horaEnLima,
} from '../../../compartido/dominio/momento-en-lima';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import {
  limitesDeLlegada,
  type VentanaDeLlegada,
} from '../../adelanto/api-adelanto';
import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import {
  cuentasDeLaAusencia,
} from '../dominio/cuentas-de-la-reserva';
import {
  lineasASusMedios,
  repartirASusMedios,
  type DevolucionPorLaPasarela,
  type LineaASuMedio,
  type PagoDelTurno,
} from '../dominio/devolucion-a-sus-medios';
import {
  motivoDeCorreccion,
  sinLlegar,
} from '../dominio/reglas-de-la-ausencia';
import {
  estadoALaVista,
  horaDeFin,
  NOMBRE_DEL_ESTADO,
} from '../dominio/reserva-a-la-vista';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import type { EstadoDeReserva } from '../dominio/reserva.repository';
import {
  AVISOS_DE_RESERVA,
  type AvisosDeReserva,
} from './avisos-de-reserva.port';

export const REGISTRO_DE_AUSENCIAS = Symbol('REGISTRO_DE_AUSENCIAS');

export interface ReservaParaAusencia {
  codigo: string;
  titularId: number;
  estado: EstadoDeReserva;
  inicio: Date;
  fin: Date;
  /** Inicio del último turno de la reserva; con un solo turno coincide con `inicio`. */
  inicioDelUltimoTurno?: Date;
  venceEn: Date | null;
  ventana: VentanaDeLlegada | null;
  cancha: string;
  cliente: string;
  adelanto: Monto;
  pagado: Monto;
  pagos: PagoDelTurno[];
  /** Desde cuándo está marcada como ausente, si lo está. */
  ausenteDesde: Date | null;
  /** Verdadero si la ausencia vigente ya disparó devolución en línea, presencial o al crédito. */
  devolucionIniciada: boolean;
}

export interface PlanDeAusencia {
  retenido: Monto;
  devolucionEnDinero: Monto;
  devolucionAlCredito: Monto;
  porLaPasarela: DevolucionPorLaPasarela[];
}

interface DatosDelTurno {
  codigo: string;
  cancha: string;
  cliente: string;
  fecha: string;
  desde: string;
  hasta: string;
  adelanto: string;
  pagado: string;
  retenido: string;
  porDevolver: string;
  lineas: LineaASuMedio[] | null;
}

export type DetalleDeLaAusencia =
  | (DatosDelTurno & { tipo: 'por-marcar' })
  | (DatosDelTurno & { tipo: 'ausente'; marcadaEn: Date; corregible: boolean });

export interface AusenciaMarcada {
  tipo: 'marcada' | 'ya-marcada';
  codigo: string;
  marcadaEn: Date;
}

export interface AusenciaCorregida {
  tipo: 'corregida';
  codigo: string;
  corregidaEn: Date;
}

export interface RegistroDeAusencias {
  buscar(codigo: string): Promise<ReservaParaAusencia | undefined>;
  /** Vuelve a leer la reserva bloqueada y la marca si `decidir` devuelve el plan de ausencia. */
  marcar(
    codigo: string,
    marcadaPorId: number,
    marcadaEn: Date,
    decidir: (
      reserva: ReservaParaAusencia,
    ) => AusenciaMarcada | { tipo: 'marcar'; plan: PlanDeAusencia },
  ): Promise<
    AusenciaMarcada & { titularId: number; devuelveEnRecepcion: boolean }
  >;
  /** Vuelve a leer la reserva bloqueada y, si `exigir` no la rechaza, la confirma de nuevo. */
  corregir(
    codigo: string,
    correccion: CorreccionDeAusencia,
    exigir: (reserva: ReservaParaAusencia) => void,
  ): Promise<AusenciaCorregida>;
}

/** Quién corrige, cuándo y por qué. */
export interface CorreccionDeAusencia {
  corregidaPorId: number;
  corregidaEn: Date;
  motivo: string;
}

function datosDelTurno(reserva: ReservaParaAusencia): DatosDelTurno {
  const cuentas = cuentasDeLaAusencia({
    adelanto: reserva.adelanto,
    pagado: reserva.pagado,
  });
  return {
    codigo: reserva.codigo,
    cancha: reserva.cancha,
    cliente: reserva.cliente,
    fecha: fechaEnLima(reserva.inicio),
    desde: horaEnLima(reserva.inicio),
    hasta: horaDeFin(reserva),
    adelanto: reserva.adelanto.enSoles(),
    pagado: reserva.pagado.enSoles(),
    retenido: cuentas.retenido.enSoles(),
    porDevolver: cuentas.porDevolver.enSoles(),
    lineas:
      cuentas.porDevolver.centimos > 0
        ? lineasASusMedios(reserva.pagos, cuentas.porDevolver)
        : null,
  };
}

function planDeAusencia(reserva: ReservaParaAusencia): PlanDeAusencia {
  const cuentas = cuentasDeLaAusencia({
    adelanto: reserva.adelanto,
    pagado: reserva.pagado,
  });
  if (cuentas.porDevolver.centimos === 0) {
    return {
      retenido: cuentas.retenido,
      devolucionEnDinero: cuentas.porDevolver,
      devolucionAlCredito: cuentas.porDevolver,
      porLaPasarela: [],
    };
  }
  const reparto = repartirASusMedios(reserva.pagos, cuentas.porDevolver);
  return {
    retenido: cuentas.retenido,
    devolucionEnDinero: reparto.resto,
    devolucionAlCredito: reparto.alCredito,
    porLaPasarela: reparto.porLaPasarela,
  };
}

/** Solo una confirmada cuya tolerancia de llegada terminó; una ya marcada se informa sin error. */
function exigirMarcable(
  reserva: ReservaParaAusencia,
  ahora: Date,
): AusenciaMarcada | undefined {
  const estado = estadoALaVista(reserva, ahora);
  if (estado === 'AUSENTE' && reserva.ausenteDesde) {
    return {
      tipo: 'ya-marcada',
      codigo: reserva.codigo,
      marcadaEn: reserva.ausenteDesde,
    };
  }
  if (estado !== 'CONFIRMADA')
    throw new ConflictoError(
      `La reserva está ${NOMBRE_DEL_ESTADO[estado]}. Solo se puede marcar como ausente una reserva confirmada.`,
      {},
    );
  const { hasta } = limitesDeLlegada(
    reserva.inicio,
    reserva.ventana ?? undefined,
    reserva.inicioDelUltimoTurno,
  );
  if (!sinLlegar(estado, hasta, ahora))
    throw new ConflictoError(
      `Se puede marcar como ausente desde las ${horaEnLima(hasta)}, cuando termina la tolerancia de llegada.`,
      {},
    );
  return undefined;
}

function exigirAusente(reserva: ReservaParaAusencia, ahora: Date): void {
  const estado = estadoALaVista(reserva, ahora);
  if (estado !== 'AUSENTE')
    throw new ConflictoError(
      `La reserva está ${NOMBRE_DEL_ESTADO[estado]}. Solo se corrige una reserva marcada como ausente.`,
      {},
    );
  if (reserva.devolucionIniciada)
    throw new ConflictoError(
      'Ya se inició una devolución por esta ausencia; no se puede corregir.',
      {},
    );
}

/**
 * Recepción o administración marca que el titular no llegó: retiene el adelanto y devuelve lo
 * pagado por encima, sin otro cobro. Solo administración corrige una marca por error sin devoluciones.
 */
@Injectable()
export class AusenciaDeReservaUseCase {
  constructor(
    @Inject(REGISTRO_DE_AUSENCIAS)
    private readonly registro: RegistroDeAusencias,
    @Inject(AVISOS_DE_RESERVA) private readonly avisos: AvisosDeReserva,
    @Inject(RELOJ) private readonly reloj: Reloj,
  ) {}

  async consultar(
    codigo: string,
    puedeCorregir: boolean,
  ): Promise<DetalleDeLaAusencia> {
    const reserva = await this.buscar(codigo);
    const ahora = this.reloj.ahora();
    const previa = exigirMarcable(reserva, ahora);
    if (previa)
      return {
        ...datosDelTurno(reserva),
        tipo: 'ausente',
        marcadaEn: previa.marcadaEn,
        corregible: puedeCorregir && !reserva.devolucionIniciada,
      };
    return { ...datosDelTurno(reserva), tipo: 'por-marcar' };
  }

  async marcar(codigo: string, usuarioId: number): Promise<AusenciaMarcada> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const ahora = this.reloj.ahora();
    const { titularId, devuelveEnRecepcion, ...resultado } =
      await this.registro.marcar(codigo, usuarioId, ahora, (reserva) => {
        const previa = exigirMarcable(reserva, ahora);
        if (previa) return previa;
        return { tipo: 'marcar', plan: planDeAusencia(reserva) };
      });
    if (resultado.tipo === 'marcada') {
      await this.avisos.reservaAusente(codigo, titularId);
      if (devuelveEnRecepcion)
        await this.avisos.cancelacionConDevolucion(codigo);
    }
    return resultado;
  }

  async corregir(
    codigo: string,
    usuarioId: number,
    datos: { motivo?: string },
  ): Promise<AusenciaCorregida> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const { motivo } = validarCampos({
      motivo: () => motivoDeCorreccion(datos.motivo),
    });
    const ahora = this.reloj.ahora();
    return this.registro.corregir(
      codigo,
      { corregidaPorId: usuarioId, corregidaEn: ahora, motivo },
      (reserva) => exigirAusente(reserva, ahora),
    );
  }

  private async buscar(codigo: string): Promise<ReservaParaAusencia> {
    const reserva = esCodigoDeReserva(codigo)
      ? await this.registro.buscar(codigo)
      : undefined;
    if (!reserva) throw new ReservaNoEncontradaError();
    return reserva;
  }
}
