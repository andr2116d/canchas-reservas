import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  type ConfirmacionDeCancelacion,
  type DecisionDeCancelacion,
  exigirQueSePuedaCancelar,
  type MotivoDeCancelacion,
  type PrevisionDeCancelacion,
  preverCancelacion,
  repartirSegunLaPrevision,
  type ReservaParaCancelar,
} from './cancelacion-del-jugador';

const DESCRIPCION_MINIMA = 10;
const DESCRIPCION_MAXIMA = 300;
const MS_POR_MINUTO = 60_000;

/** Lo que confirma el personal: el motivo, qué falló si es del local, la forma y el total mostrado. */
export interface PedidoDeRecepcion extends ConfirmacionDeCancelacion {
  motivo: MotivoDeCancelacion;
  descripcion?: string;
}

/**
 * Por una falla del local se devuelve el 100 % de lo pagado, en dinero o en crédito, sin importar
 * la anticipación (marco legal 9.3; Ley 29571, arts. 18 y 19).
 */
function preverPorFalla(
  reserva: ReservaParaCancelar,
  ahora: Date,
): PrevisionDeCancelacion {
  exigirQueSePuedaCancelar(reserva, ahora, { antesDelInicio: false });
  const pagado = reserva.pagado;
  const delAdelanto = Math.min(reserva.adelanto.centimos, pagado.centimos);
  const soles = (centimos: number) => Monto.desdeCentimos(centimos).enSoles();
  return {
    desdeHoras: 0,
    porcentaje: 100,
    formas: pagado.centimos > 0 ? ['DINERO', 'CREDITO'] : [],
    devolucionDelAnticipo: soles(delAdelanto),
    excedente: soles(pagado.centimos - delAdelanto),
    retenido: '0.00',
    totalADevolver: pagado.enSoles(),
    pagado: pagado.enSoles(),
    minutosDeAnticipacion: Math.max(
      0,
      Math.floor((reserva.inicio.getTime() - ahora.getTime()) / MS_POR_MINUTO),
    ),
  };
}

/** Lo que pasaría al cancelar ahora desde recepción con ese motivo. */
export function preverCancelacionEnRecepcion(
  reserva: ReservaParaCancelar,
  ahora: Date,
  motivo: MotivoDeCancelacion,
): PrevisionDeCancelacion {
  return motivo === 'FALLA_DEL_LOCAL'
    ? preverPorFalla(reserva, ahora)
    : preverCancelacion(reserva, ahora);
}

function leerDescripcion(texto: string | undefined): string {
  const descripcion = texto?.trim() ?? '';
  if (
    descripcion.length < DESCRIPCION_MINIMA ||
    descripcion.length > DESCRIPCION_MAXIMA
  )
    throw new ReglaInvalidaError({
      descripcion: `Describe la falla del local en ${DESCRIPCION_MINIMA} a ${DESCRIPCION_MAXIMA} caracteres.`,
    });
  return descripcion;
}

/** Al confirmar: la descripción si es una falla del local y el reparto que se mostró. */
export function decidirCancelacionEnRecepcion(
  reserva: ReservaParaCancelar,
  ahora: Date,
  pedido: PedidoDeRecepcion,
): DecisionDeCancelacion {
  const porFalla = pedido.motivo === 'FALLA_DEL_LOCAL';
  const descripcion = porFalla ? leerDescripcion(pedido.descripcion) : null;
  const prevision = preverCancelacionEnRecepcion(reserva, ahora, pedido.motivo);
  return {
    motivo: pedido.motivo,
    descripcion,
    ...repartirSegunLaPrevision(prevision, reserva.pagado, pedido),
  };
}
