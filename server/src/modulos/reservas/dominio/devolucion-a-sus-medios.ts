import { Monto } from '../../../compartido/dominio/monto.value-object';

/** Cómo se pagó una parte del turno. BILLETERA es el pago con QR (Yape, Plin u otra app). */
export type MedioDelPago =
  | 'TARJETA'
  | 'YAPE'
  | 'BILLETERA'
  | 'EFECTIVO'
  | 'PLIN'
  | 'CREDITO';

/** Un pago del turno, en el orden en que se hizo; `intentoId` solo si se cobró en línea. */
export interface PagoDelTurno {
  intentoId: number | null;
  medio: MedioDelPago;
  monto: Monto;
}

/** Lo que la pasarela devuelve sola a un cobro: a su tarjeta o a su Yape. */
export interface DevolucionPorLaPasarela {
  intentoId: number;
  medio: 'TARJETA' | 'YAPE';
  monto: Monto;
}

/** De dónde viene lo que no vuelve solo: un pago con QR, uno en el local o el crédito usado. */
export type OrigenDelResto = 'BILLETERA' | 'EN_EL_LOCAL' | 'CREDITO';

export interface RepartoASusMedios {
  porLaPasarela: DevolucionPorLaPasarela[];
  /** Lo que no puede volver solo (QR, pagos en el local, crédito): en crédito o en recepción. */
  resto: Monto;
  restoPorOrigen: { origen: OrigenDelResto; monto: Monto }[];
}

/** Solo un cobro en línea con tarjeta o Yape tiene un cargo que la pasarela puede devolver. */
function devolucionAutomatica(
  pago: PagoDelTurno,
): Pick<DevolucionPorLaPasarela, 'intentoId' | 'medio'> | null {
  if (pago.intentoId === null) return null;
  if (pago.medio !== 'TARJETA' && pago.medio !== 'YAPE') return null;
  return { intentoId: pago.intentoId, medio: pago.medio };
}

function origenDelResto(pago: PagoDelTurno): OrigenDelResto {
  if (pago.medio === 'CREDITO') return 'CREDITO';
  return pago.medio === 'BILLETERA' && pago.intentoId !== null
    ? 'BILLETERA'
    : 'EN_EL_LOCAL';
}

/** Suma `centimos` a lo que ya lleva `clave` en el mapa. */
function sumarEn<K>(mapa: Map<K, number>, clave: K, centimos: number) {
  mapa.set(clave, (mapa.get(clave) ?? 0) + centimos);
}

/**
 * Reparte lo que se devuelve desde el último pago hacia atrás: lo retenido sale de los primeros.
 * La pasarela no devuelve a un cargo más de lo que se le cobró, así que cada uno recibe lo suyo.
 */
export function repartirASusMedios(
  pagos: PagoDelTurno[],
  aDevolver: Monto,
): RepartoASusMedios {
  const porIntento = new Map<number, DevolucionPorLaPasarela>();
  const porOrigen = new Map<OrigenDelResto, number>();
  let falta = aDevolver.centimos;
  for (const pago of [...pagos].reverse()) {
    const parte = Math.min(falta, pago.monto.centimos);
    if (parte === 0) break;
    falta -= parte;
    const automatica = devolucionAutomatica(pago);
    if (!automatica) {
      sumarEn(porOrigen, origenDelResto(pago), parte);
      continue;
    }
    const previa = porIntento.get(automatica.intentoId)?.monto.centimos ?? 0;
    porIntento.set(automatica.intentoId, {
      ...automatica,
      monto: Monto.desdeCentimos(previa + parte),
    });
  }
  // Lo que pasa de lo pagado (no debería ocurrir) nunca se pide a la pasarela.
  if (falta > 0) sumarEn(porOrigen, 'EN_EL_LOCAL', falta);
  const restoPorOrigen = [...porOrigen].map(([origen, centimos]) => ({
    origen,
    monto: Monto.desdeCentimos(centimos),
  }));
  return {
    porLaPasarela: [...porIntento.values()],
    resto: Monto.desdeCentimos(
      restoPorOrigen.reduce((suma, { monto }) => suma + monto.centimos, 0),
    ),
    restoPorOrigen,
  };
}

/** Un renglón de «a los medios con que pagaste»: cuánto vuelve a cada medio y si vuelve solo. */
export interface LineaASuMedio {
  medio: DevolucionPorLaPasarela['medio'] | OrigenDelResto;
  monto: string;
  vuelveSolo: boolean;
}

/**
 * Lo que vuelve a cada medio, primero lo que devuelve la pasarela; null si nada vuelve solo,
 * porque entonces devolver «a sus medios» es lo mismo que devolver en recepción.
 */
export function lineasASusMedios(
  pagos: PagoDelTurno[],
  aDevolver: Monto,
): LineaASuMedio[] | null {
  const { porLaPasarela, restoPorOrigen } = repartirASusMedios(
    pagos,
    aDevolver,
  );
  if (porLaPasarela.length === 0) return null;
  const porMedio = new Map<DevolucionPorLaPasarela['medio'], number>();
  for (const { medio, monto } of porLaPasarela)
    sumarEn(porMedio, medio, monto.centimos);
  return [
    ...[...porMedio].map(([medio, centimos]) => ({
      medio,
      monto: Monto.desdeCentimos(centimos).enSoles(),
      vuelveSolo: true,
    })),
    ...restoPorOrigen.map(({ origen, monto }) => ({
      medio: origen,
      monto: monto.enSoles(),
      vuelveSolo: false,
    })),
  ];
}

/**
 * Quita «todo en recepción» si algo de lo devuelto vuelve a una tarjeta: solo vuelve a ella o
 * va como crédito, para que una tarjeta robada no se convierta en efectivo.
 */
export function sinRecepcionSiVuelveATarjeta<F extends string>(
  formas: F[],
  lineas: LineaASuMedio[] | null,
): F[] {
  const vuelveATarjeta = lineas?.some(({ medio }) => medio === 'TARJETA');
  return vuelveATarjeta ? formas.filter((forma) => forma !== 'DINERO') : formas;
}
