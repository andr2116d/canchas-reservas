import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import { PorcentajeDeAdelanto } from '../../adelanto/api-adelanto';
import type {
  ReglaDeCancelacionRepository,
  VersionDeLaRegla,
} from '../../cancelacion/api-cancelacion';
import type {
  MinutosParaPagar,
  PlazoVigenteUseCase,
} from '../../plazo-de-pago/api-plazo-de-pago';
import { repartirAdelanto } from '../dominio/reparto-del-adelanto';
import { ReservasSinConfigurarError } from '../dominio/reservas-sin-configurar.error';
import { TurnoNoDisponibleError } from '../dominio/turno-no-disponible.error';
import { elegirTurnosSeguidos } from '../dominio/turnos-seguidos';
import type {
  TurnoDelLocal,
  TurnosDelLocal,
  TurnosPedidos,
} from './turnos-del-local.port';

/** El tope de turnos seguidos que rige para la web. */
export interface TopeDeLaWeb {
  ejecutar(): Promise<{ valor: number }>;
}

/** Desde la web una reserva no pasa del tope de turnos que fijó administración; devuelve el tope. */
export async function exigirTopeDeLaWeb(
  topes: TopeDeLaWeb,
  turnos: number,
): Promise<number> {
  const tope = (await topes.ejecutar()).valor;
  if (turnos > tope)
    throw new ReglaInvalidaError({
      turnos: `Desde la web se separan hasta ${tope} turnos seguidos.`,
    });
  return tope;
}

export interface DependenciasDelTurno {
  turnos: TurnosDelLocal;
  reglas: Pick<ReglaDeCancelacionRepository, 'vigente'>;
  plazos: Pick<PlazoVigenteUseCase, 'ejecutar'>;
}

/** Un turno elegido, con su precio y su parte del adelanto. */
export interface TurnoElegido {
  desde: string;
  hasta: string;
  inicio: Date;
  fin: Date;
  precio: Monto;
  adelanto: Monto;
}

/** Los turnos seguidos que se pueden separar, con los montos de la reserva y las reglas de hoy. */
export interface TurnosParaReservar {
  cancha: TurnoDelLocal['cancha'];
  fecha: string;
  turnos: TurnoElegido[];
  /** Del primer turno al último. */
  desde: string;
  hasta: string;
  inicio: Date;
  fin: Date;
  /** La suma de los precios de los turnos. */
  precio: Monto;
  /** El porcentaje del total, redondeado una sola vez y repartido entre los turnos. */
  adelanto: Monto;
  porcentajeDeAdelanto: number;
  regla: VersionDeLaRegla;
  /** El plazo para pagar que rige ahora: la reserva guarda su vencimiento con él. */
  plazo: MinutosParaPagar;
}

/** Los montos de la reserva: la suma de los turnos y el adelanto de ese total, repartido. */
function conMontos(elegidos: TurnoDelLocal[], porcentaje: number) {
  const precios = elegidos.map((turno) => Monto.crear(turno.precio));
  const precio = Monto.desdeCentimos(
    precios.reduce((suma, monto) => suma + monto.centimos, 0),
  );
  const adelanto =
    PorcentajeDeAdelanto.restaurar(porcentaje).adelantoDe(precio);
  const partes = repartirAdelanto(adelanto, precios);
  const turnos = elegidos.map(
    ({ desde, hasta, inicio, fin }, i): TurnoElegido => ({
      desde,
      hasta,
      inicio,
      fin,
      precio: precios[i],
      adelanto: partes[i],
    }),
  );
  return { turnos, precio, adelanto };
}

/**
 * Los turnos pedidos, si se pueden separar: seguidos, todos libres y con todo lo que se muestra
 * antes de confirmar. Se separan todos o ninguno.
 */
export async function turnosParaReservar(
  de: DependenciasDelTurno,
  pedido: TurnosPedidos,
): Promise<TurnosParaReservar> {
  const [delDia, regla, plazo] = await Promise.all([
    de.turnos.delDia(pedido.canchaId, pedido.fecha),
    de.reglas.vigente(),
    de.plazos.ejecutar(),
  ]);
  if (!delDia) throw new TurnoNoDisponibleError();
  const elegidos = elegirTurnosSeguidos(delDia, pedido.desde, pedido.turnos);
  const porcentaje = elegidos[0].adelanto?.porcentaje;
  if (porcentaje === undefined)
    throw new ReservasSinConfigurarError('el adelanto');
  if (!regla) throw new ReservasSinConfigurarError('la regla de cancelación');
  const primero = elegidos[0];
  const ultimo = elegidos[elegidos.length - 1];
  return {
    cancha: primero.cancha,
    fecha: primero.fecha,
    ...conMontos(elegidos, porcentaje),
    desde: primero.desde,
    hasta: ultimo.hasta,
    inicio: primero.inicio,
    fin: ultimo.fin,
    porcentajeDeAdelanto: porcentaje,
    regla,
    plazo,
  };
}
