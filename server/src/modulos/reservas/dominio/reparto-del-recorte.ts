import {
  type Cobro,
  validarCobro,
  validarCobroPresencial,
} from '../../../compartido/dominio/cobro';
import {
  ConflictoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import type { FormaDeDevolucion } from '../../cancelacion/api-cancelacion';
import {
  type DevolucionPorLaPasarela,
  repartirASusMedios,
} from './devolucion-a-sus-medios';
import type {
  EntregaDeDevolucionSolicitada,
  PedidoDeRecorte,
  PrevisionDeRecorte,
  ReservaParaRecortar,
} from './recorte-de-turnos.tipos';

const CERO = Monto.desdeCentimos(0);
const sumar = (montos: Monto[]) =>
  Monto.desdeCentimos(montos.reduce((s, m) => s + m.centimos, 0));
export const enCentimos = (soles: string) => Math.round(Number(soles) * 100);
export const deSoles = (soles: string) => Monto.desdeCentimos(enCentimos(soles));

function elegirForma<F extends string>(
  formas: F[],
  pedida: F | undefined,
  campo: 'forma' | 'restoEn',
): F {
  if (formas.length === 1 && !pedida) return formas[0];
  if (pedida && formas.includes(pedida)) return pedida;
  throw new ReglaInvalidaError({
    [campo]: pedida
      ? 'Esa forma de devolución no está disponible para este recorte.'
      : 'Elige cómo se devuelve la diferencia.',
  });
}

export function repartirDevolucionDeRecorte(
  prevision: PrevisionDeRecorte,
  reserva: ReservaParaRecortar,
  pedido: PedidoDeRecorte,
) {
  const aDevolver = deSoles(prevision.aDevolver);
  if (aDevolver.centimos === 0) {
    if (pedido.entregaEnElActo) {
      throw new ReglaInvalidaError({
        entregaEnElActo: 'No hay diferencia por devolver en este recorte.',
      });
    }
    return {
      devolucionEnDinero: CERO,
      devolucionEnCredito: CERO,
      devolucionPorLaPasarela: CERO,
      devolucionesPorLaPasarela: [] as DevolucionPorLaPasarela[],
    };
  }
  const forma = elegirForma(prevision.formas, pedido.forma, 'forma');
  if (forma === 'DINERO')
    return {
      devolucionEnDinero: aDevolver,
      devolucionEnCredito: CERO,
      devolucionPorLaPasarela: CERO,
      devolucionesPorLaPasarela: [],
    };
  if (forma === 'CREDITO')
    return {
      devolucionEnDinero: CERO,
      devolucionEnCredito: aDevolver,
      devolucionPorLaPasarela: CERO,
      devolucionesPorLaPasarela: [],
    };
  const { porLaPasarela, resto } = repartirASusMedios(reserva.pagos, aDevolver);
  // Lo que no vuelve solo (QR, pagos en el local, crédito) nunca es de una tarjeta.
  const formasDelResto: FormaDeDevolucion[] = prevision.formas.includes('CREDITO')
    ? ['DINERO', 'CREDITO']
    : ['DINERO'];
  const restoEn =
    resto.centimos > 0
      ? elegirForma(formasDelResto, pedido.restoEn, 'restoEn')
      : null;
  return {
    devolucionEnDinero: restoEn === 'DINERO' ? resto : CERO,
    devolucionEnCredito: restoEn === 'CREDITO' ? resto : CERO,
    devolucionPorLaPasarela: sumar(porLaPasarela.map((d) => d.monto)),
    devolucionesPorLaPasarela: porLaPasarela,
  };
}

export function resolverCobroDeRecorte(
  prevision: PrevisionDeRecorte,
  pedido: PedidoDeRecorte,
): Cobro | null {
  const minimo = deSoles(prevision.aCobrarAhora);
  const maximo = Monto.desdeCentimos(
    minimo.centimos + enCentimos(prevision.saldoRestante),
  );
  if (!pedido.cobro) {
    if (minimo.centimos > 0) {
      throw new ReglaInvalidaError({
        cobro: `Falta cobrar al menos S/ ${minimo.enSoles()} para dejar la reserva al día.`,
      });
    }
    return null;
  }
  if (maximo.centimos === 0) {
    throw new ReglaInvalidaError({
      cobro: 'No queda saldo por cobrar en esta reserva.',
    });
  }
  return validarCobroPresencial(
    pedido.cobro,
    (monto) => {
      if (monto.centimos < minimo.centimos)
        throw new ValorInvalidoError(`El cobro mínimo es S/ ${minimo.enSoles()}.`);
      if (monto.centimos > maximo.centimos)
        throw new ValorInvalidoError(
          `El cobro no puede pasar de S/ ${maximo.enSoles()}.`,
        );
    },
    undefined,
    { monto: maximo, sentido: 'COBRO' },
  );
}

export function resolverEntregaDeRecorte(
  reserva: ReservaParaRecortar,
  devolucionEnDinero: Monto,
  entrega?: EntregaDeDevolucionSolicitada,
): Cobro | null {
  if (!entrega) return null;
  if (devolucionEnDinero.centimos === 0) {
    throw new ReglaInvalidaError({
      entregaEnElActo: 'No hay devolución en dinero para entregar en el acto.',
    });
  }
  if (!reserva.titular.identidadValidada) {
    throw new ConflictoError(
      'Valida primero el documento del titular para entregar la devolución en recepción, o déjala pendiente por devolver.',
      {},
    );
  }
  const montoAEntregar =
    entrega.metodo === 'EFECTIVO'
      ? devolucionEnDinero.haciaArriba().enSoles()
      : devolucionEnDinero.enSoles();
  return validarCobro(
    { ...entrega, monto: montoAEntregar },
    (monto) => {
      if (monto.centimos !== devolucionEnDinero.centimos)
        throw new ValorInvalidoError(
          `El importe a devolver es S/ ${devolucionEnDinero.enSoles()}.`,
        );
    },
    undefined,
    { monto: devolucionEnDinero, sentido: 'DEVOLUCION' },
  );
}
