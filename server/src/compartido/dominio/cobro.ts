import { Monto } from './monto.value-object';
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
  monto: Monto;
  metodo: MetodoDePago;
  numeroOperacion: string | null;
}

export function validarCobro(
  datos: CobroSolicitado,
  exigirMonto: (monto: Monto) => void,
  leerMonto = (texto: string) => Monto.crear(texto),
): Cobro {
  return validarCampos({
    monto: () => {
      const texto = datos.monto?.trim() ?? '';
      const monto = /^0+(?:[.,]0{1,2})?$/.test(texto)
        ? Monto.desdeCentimos(0)
        : leerMonto(texto);
      exigirMonto(monto);
      return monto;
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
}
