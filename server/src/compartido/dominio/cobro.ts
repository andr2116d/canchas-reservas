import { MONEDA_MAS_CHICA, Monto } from './monto.value-object';
import { validarCampos } from './validar-campos';
import { ValorInvalidoError } from './valor-invalido.error';

export const METODOS_DE_PAGO = ['EFECTIVO', 'YAPE', 'PLIN'] as const;
export type MetodoDePago = (typeof METODOS_DE_PAGO)[number];

/** Cómo se pagó: en el local, en línea con tarjeta, Yape o QR (billetera), o con crédito a favor. */
export type MetodoDeUnPago = MetodoDePago | 'TARJETA' | 'CREDITO' | 'BILLETERA';

/** Un método con el que el personal cobra o devuelve en el local; si no, vacío. */
export const metodoDelLocal = (metodo: MetodoDeUnPago): MetodoDePago | null =>
  (METODOS_DE_PAGO as readonly string[]).includes(metodo)
    ? (metodo as MetodoDePago)
    : null;

export interface CobroSolicitado {
  monto?: string;
  metodo?: MetodoDePago;
  numeroOperacion?: string;
}

export interface Cobro {
  /** Lo que cuenta para la reserva o la devolución. */
  monto: Monto;
  metodo: MetodoDePago;
  numeroOperacion: string | null;
  /** En efectivo, la diferencia con lo que se entregó en monedas (10 céntimos como máximo). */
  redondeo: Monto;
}

/** El monto exacto que se cobra o se devuelve, para aceptarlo en efectivo redondeado a favor del cliente. */
export interface MontoExacto {
  monto: Monto;
  sentido: 'COBRO' | 'DEVOLUCION';
}

const SIN_REDONDEO = Monto.desdeCentimos(0);
const SIN_MONEDAS = 'no hay monedas de 1 ni de 5 céntimos';

/**
 * En efectivo solo se entregan múltiplos de 10 céntimos. Si el monto exacto tiene céntimos
 * sueltos, se acepta redondeado a favor del cliente (el cobro baja, la devolución sube).
 */
function enMonedas(tipeado: Monto, exacto?: MontoExacto) {
  if (exacto) {
    const aFavor =
      exacto.sentido === 'COBRO'
        ? exacto.monto.haciaAbajo()
        : exacto.monto.haciaArriba();
    const redondeo = Math.abs(exacto.monto.centimos - aFavor.centimos);
    if (redondeo > 0 && tipeado.centimos === aFavor.centimos)
      return { monto: exacto.monto, redondeo: Monto.desdeCentimos(redondeo) };
    if (redondeo > 0 && tipeado.centimos === exacto.monto.centimos) {
      const verbo = exacto.sentido === 'COBRO' ? 'cobran' : 'devuelven';
      throw new ValorInvalidoError(
        `En efectivo se ${verbo} S/ ${aFavor.enSoles()}: ${SIN_MONEDAS}.`,
      );
    }
  }
  if (tipeado.centimos % MONEDA_MAS_CHICA === 0)
    return { monto: tipeado, redondeo: SIN_REDONDEO };
  throw new ValorInvalidoError(
    `En efectivo usa múltiplos de 10 céntimos: ${SIN_MONEDAS}.`,
  );
}

export function validarCobro(
  datos: CobroSolicitado,
  exigirMonto: (monto: Monto) => void,
  leerMonto = (texto: string) => Monto.crear(texto),
  exacto?: MontoExacto,
): Cobro {
  let redondeo = SIN_REDONDEO;
  const cobro = validarCampos({
    monto: () => {
      const texto = datos.monto?.trim() ?? '';
      const tipeado = /^0+(?:[.,]0{1,2})?$/.test(texto)
        ? Monto.desdeCentimos(0)
        : leerMonto(texto);
      const efectivo = datos.metodo === 'EFECTIVO' && tipeado.centimos > 0;
      const contable = efectivo
        ? enMonedas(tipeado, exacto)
        : { monto: tipeado, redondeo };
      redondeo = contable.redondeo;
      exigirMonto(contable.monto);
      return contable.monto;
    },
    metodo: () => {
      if (!datos.metodo)
        throw new ValorInvalidoError('Elige el método de pago.');
      return datos.metodo;
    },
    numeroOperacion: () => {
      if (!datos.metodo || datos.metodo === 'EFECTIVO') return null;
      const numero = datos.numeroOperacion?.trim();
      if (!numero)
        throw new ValorInvalidoError('Ingresa el número de operación.');
      return numero.toUpperCase();
    },
  });
  return { ...cobro, redondeo };
}
