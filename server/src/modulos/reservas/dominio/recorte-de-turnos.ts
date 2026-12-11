import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  calcularCompensacionPorTurnos,
  type FormaDeDevolucion,
  ReglaDeCancelacion,
} from '../../cancelacion/api-cancelacion';
import {
  lineasASusMedios,
  sinRecepcionParaTarjetaOCredito,
} from './devolucion-a-sus-medios';
import { estadoALaVista, NOMBRE_DEL_ESTADO } from './reserva-a-la-vista';
import {
  type DecisionDeRecorte,
  type PedidoDeRecorte,
  type PrevisionDeRecorte,
  RecorteCambioError,
  type ReservaParaRecortar,
  type TurnoDeLaReserva,
} from './recorte-de-turnos.tipos';
import {
  deSoles,
  repartirDevolucionDeRecorte,
  resolverCobroDeRecorte,
  resolverEntregaDeRecorte,
} from './reparto-del-recorte';

export * from './recorte-de-turnos.tipos';

const sumar = (montos: Monto[]) =>
  Monto.desdeCentimos(montos.reduce((s, m) => s + m.centimos, 0));

function exigirRecortable(
  reserva: ReservaParaRecortar,
  cantidad: number,
  ahora: Date,
): {
  estado: 'CONFIRMADA' | 'EN_JUEGO';
  restantes: TurnoDeLaReserva[];
  quitados: TurnoDeLaReserva[];
} {
  const estado = estadoALaVista(reserva, ahora);
  if (estado !== 'CONFIRMADA' && estado !== 'EN_JUEGO') {
    throw new ConflictoError(
      `La reserva está ${NOMBRE_DEL_ESTADO[estado]}. Solo se pueden quitar turnos de una reserva confirmada o en juego.`,
      {},
    );
  }
  if (reserva.turnos.length < 2) {
    throw new ConflictoError(
      'La reserva tiene un solo turno: para liberarla completa, cancélala.',
      {},
    );
  }
  if (
    !Number.isInteger(cantidad) ||
    cantidad < 1 ||
    cantidad >= reserva.turnos.length
  ) {
    throw new ConflictoError(
      `Se pueden quitar entre 1 y ${reserva.turnos.length - 1} turnos (debe quedar al menos uno).`,
      {},
    );
  }
  const corte = reserva.turnos.length - cantidad;
  const restantes = reserva.turnos.slice(0, corte);
  const quitados = reserva.turnos.slice(corte);
  if (quitados[0].inicio <= ahora) {
    throw new ConflictoError(
      'Solo se pueden quitar turnos que todavía no empezaron.',
      {},
    );
  }
  return { estado, restantes, quitados };
}

function cuentasDelRecorte(
  estado: 'CONFIRMADA' | 'EN_JUEGO',
  reserva: ReservaParaRecortar,
  {
    precioNuevo,
    adelantoNuevo,
    retenido,
    ofreceCredito,
  }: {
    precioNuevo: Monto;
    adelantoNuevo: Monto;
    retenido: Monto;
    ofreceCredito: boolean;
  },
) {
  const deudaTotal = precioNuevo.centimos + retenido.centimos;
  const minimo =
    estado === 'EN_JUEGO'
      ? deudaTotal
      : adelantoNuevo.centimos + retenido.centimos;
  const aDevolver = Monto.desdeCentimos(
    Math.max(reserva.pagado.centimos - deudaTotal, 0),
  );
  const aCobrarAhora = Monto.desdeCentimos(
    Math.max(minimo - reserva.pagado.centimos, 0),
  );
  const saldoRestante = Monto.desdeCentimos(
    Math.max(deudaTotal - reserva.pagado.centimos - aCobrarAhora.centimos, 0),
  );
  const aSusMedios =
    aDevolver.centimos > 0 ? lineasASusMedios(reserva.pagos, aDevolver) : null;
  const formasBase: FormaDeDevolucion[] =
    aDevolver.centimos === 0
      ? []
      : ofreceCredito
        ? ['DINERO', 'CREDITO']
        : ['DINERO'];
  return {
    aDevolver: aDevolver.enSoles(),
    aCobrarAhora: aCobrarAhora.enSoles(),
    saldoRestante: saldoRestante.enSoles(),
    formas: aSusMedios
      ? (['A_SUS_MEDIOS', ...sinRecepcionParaTarjetaOCredito(formasBase, aSusMedios)] as const)
      : formasBase,
    aSusMedios,
  };
}

/** Calcula qué queda, qué se retiene y si toca cobrar o devolver al quitar los últimos `cantidad` turnos. */
export function preverRecorte(
  reserva: ReservaParaRecortar,
  cantidad: number,
  ahora: Date,
): PrevisionDeRecorte {
  const { estado, restantes, quitados } = exigirRecortable(
    reserva,
    cantidad,
    ahora,
  );
  const precioNuevo = sumar(restantes.map((t) => t.precio));
  const adelantoNuevo = sumar(restantes.map((t) => t.adelanto));
  const comp = calcularCompensacionPorTurnos(
    ReglaDeCancelacion.restaurar(reserva.rangos),
    { turnos: quitados, pagado: sumar(quitados.map((t) => t.adelanto)), ahora },
  );
  const retenido = deSoles(comp.retenido);
  const cuentas = cuentasDelRecorte(estado, reserva, {
    precioNuevo,
    adelantoNuevo,
    retenido,
    ofreceCredito: comp.formas.includes('CREDITO'),
  });
  return {
    cantidad,
    precioAnterior: sumar(reserva.turnos.map((t) => t.precio)).enSoles(),
    precioNuevo: precioNuevo.enSoles(),
    adelantoAnterior: sumar(reserva.turnos.map((t) => t.adelanto)).enSoles(),
    adelantoNuevo: adelantoNuevo.enSoles(),
    pagadoAntes: reserva.pagado.enSoles(),
    retenido: retenido.enSoles(),
    ...cuentas,
    formas: [...cuentas.formas],
    turnosRestantes: restantes.map((t) => ({
      inicio: t.inicio,
      fin: t.fin,
      precio: t.precio.enSoles(),
      adelanto: t.adelanto.enSoles(),
      sinEmpezar: t.inicio > ahora,
    })),
    turnosQuitados: comp.turnos.map((t, i) => ({
      ...t,
      fin: quitados[i].fin,
      precio: quitados[i].precio.enSoles(),
      adelanto: quitados[i].adelanto.enSoles(),
    })),
  };
}

/** Comprueba lo que se mostró y arma la decisión completa e inmutable del recorte. */
export function decidirRecorte(
  reserva: ReservaParaRecortar,
  ahora: Date,
  pedido: PedidoDeRecorte,
): DecisionDeRecorte {
  const prevision = preverRecorte(reserva, pedido.cantidad, ahora);
  if (
    pedido.totalADevolver !== prevision.aDevolver ||
    pedido.retenido !== prevision.retenido
  ) {
    throw new RecorteCambioError(prevision);
  }
  const reparto = repartirDevolucionDeRecorte(prevision, reserva, pedido);
  return {
    finAnterior: reserva.turnos[reserva.turnos.length - 1].fin,
    finNuevo:
      prevision.turnosRestantes[prevision.turnosRestantes.length - 1].fin,
    precioAnterior: deSoles(prevision.precioAnterior),
    precioNuevo: deSoles(prevision.precioNuevo),
    adelantoAnterior: deSoles(prevision.adelantoAnterior),
    adelantoNuevo: deSoles(prevision.adelantoNuevo),
    pagadoAntes: reserva.pagado,
    retenido: deSoles(prevision.retenido),
    ...reparto,
    cobro: resolverCobroDeRecorte(prevision, pedido),
    entregaEnElActo: resolverEntregaDeRecorte(
      reserva,
      reparto.devolucionEnDinero,
      pedido.entregaEnElActo,
    ),
    turnosQuitados: prevision.turnosQuitados.map((t) => ({
      inicio: t.inicio,
      fin: t.fin,
      precio: deSoles(t.precio),
      adelanto: deSoles(t.adelanto),
      minutosDeAnticipacion: t.minutosDeAnticipacion,
      desdeHoras: t.desdeHoras,
      porcentaje: t.porcentaje,
      anticipo: deSoles(t.anticipo),
      devuelto: deSoles(t.devolucion),
      retenido: deSoles(t.retenido),
    })),
  };
}
