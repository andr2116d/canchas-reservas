import type { EleccionDeComprobanteSolicitada } from './comprobante-de-cobro';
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

export interface CobroSolicitado extends EleccionDeComprobanteSolicitada {
  monto?: string;
  metodo?: MetodoDePago;
  numeroOperacion?: string;
  evidenciaId?: number;
}

export interface Cobro {
  /** Lo que cuenta para la reserva o la devolución. */
  monto: Monto;
  metodo: MetodoDePago;
  numeroOperacion: string | null;
  /** En efectivo, la diferencia con lo que se entregó en monedas (10 céntimos como máximo). */
  redondeo: Monto;
  /** Evidencia fotográfica en S3 cuando el cobro en recepción fue con Yape o Plin. */
  evidenciaId?: number | null;
  /** Elección de boleta o factura enviada al registrar el cobro presencial. */
  comprobante?: EleccionDeComprobanteSolicitada;
}

/** El monto exacto que se cobra o se devuelve, para aceptarlo en efectivo redondeado a favor del cliente. */
export interface MontoExacto {
  monto: Monto;
  sentido: 'COBRO' | 'DEVOLUCION';
}

const SIN_REDONDEO = Monto.desdeCentimos(0);
const SIN_MONEDAS = 'no hay monedas de 1 ni de 5 céntimos';
const OPERACION_YAPE = /^\d{6,10}$/;
const OPERACION_PLIN = /^(?=(?:.*\d){4})[A-Z0-9]{6,20}$/;

function leerOperacionEstricta(metodo: MetodoDePago, texto: string): string {
  const normalizado = texto.trim().toUpperCase();
  if (!normalizado) {
    throw new ValorInvalidoError('Ingresa el número de operación.');
  }
  if (metodo === 'YAPE' && !OPERACION_YAPE.test(normalizado)) {
    throw new ValorInvalidoError(
      'Ingresa un número de operación de Yape válido (6 a 10 dígitos).',
    );
  }
  if (metodo === 'PLIN' && !OPERACION_PLIN.test(normalizado)) {
    throw new ValorInvalidoError(
      'Ingresa un número de operación de Plin válido (6 a 20 caracteres, sin espacios).',
    );
  }
  return normalizado;
}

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

function leerMontoDelCobro(
  datos: CobroSolicitado,
  exigirMonto: (monto: Monto) => void,
  leerMonto: (texto: string) => Monto,
  exacto?: MontoExacto,
) {
  const texto = datos.monto?.trim() ?? '';
  const tipeado = /^0+(?:[.,]0{1,2})?$/.test(texto)
    ? Monto.desdeCentimos(0)
    : leerMonto(texto);
  const efectivo = datos.metodo === 'EFECTIVO' && tipeado.centimos > 0;
  const contable = efectivo
    ? enMonedas(tipeado, exacto)
    : { monto: tipeado, redondeo: SIN_REDONDEO };
  exigirMonto(contable.monto);
  return contable;
}

function leerEvidencia(
  datos: CobroSolicitado,
  estrictoConEvidencia: boolean,
): number | null {
  if (!estrictoConEvidencia || !datos.metodo || datos.metodo === 'EFECTIVO') {
    return null;
  }
  if (!Number.isInteger(datos.evidenciaId) || (datos.evidenciaId ?? 0) < 1) {
    throw new ValorInvalidoError('Sube la captura del comprobante de pago.');
  }
  return datos.evidenciaId ?? null;
}

function leerNumeroDeOperacion(
  datos: CobroSolicitado,
  estrictoConEvidencia: boolean,
): string | null {
  if (!datos.metodo || datos.metodo === 'EFECTIVO') return null;
  if (estrictoConEvidencia) {
    return leerOperacionEstricta(datos.metodo, datos.numeroOperacion ?? '');
  }
  const numero = datos.numeroOperacion?.trim();
  if (!numero) throw new ValorInvalidoError('Ingresa el número de operación.');
  return numero.toUpperCase();
}

function ejecutarValidacion(
  datos: CobroSolicitado,
  exigirMonto: (monto: Monto) => void,
  leerMonto: (texto: string) => Monto,
  opciones: { exacto?: MontoExacto; estrictoConEvidencia: boolean },
): Cobro {
  let redondeo = SIN_REDONDEO;
  const cobro = validarCampos({
    monto: () => {
      const contable = leerMontoDelCobro(
        datos,
        exigirMonto,
        leerMonto,
        opciones.exacto,
      );
      redondeo = contable.redondeo;
      return contable.monto;
    },
    metodo: () => {
      if (!datos.metodo)
        throw new ValorInvalidoError('Elige el método de pago.');
      return datos.metodo;
    },
    numeroOperacion: () =>
      leerNumeroDeOperacion(datos, opciones.estrictoConEvidencia),
    evidenciaId: () => leerEvidencia(datos, opciones.estrictoConEvidencia),
  });
  if (!opciones.estrictoConEvidencia) {
    return {
      monto: cobro.monto,
      metodo: cobro.metodo,
      numeroOperacion: cobro.numeroOperacion,
      redondeo,
    };
  }
  return {
    ...cobro,
    redondeo,
    comprobante: {
      boletaSinDocumento: datos.boletaSinDocumento,
      documentoDeBoleta: datos.documentoDeBoleta,
      factura: datos.factura,
    },
  };
}

/** Valida un movimiento de dinero en recepción (devoluciones sin foto obligatoria). */
export function validarCobro(
  datos: CobroSolicitado,
  exigirMonto: (monto: Monto) => void,
  leerMonto = (texto: string) => Monto.crear(texto),
  exacto?: MontoExacto,
): Cobro {
  return ejecutarValidacion(datos, exigirMonto, leerMonto, {
    exacto,
    estrictoConEvidencia: false,
  });
}

/**
 * Valida un cobro presencial en recepción: exige código de operación en formato real y captura
 * fotográfica en S3 cuando el cliente paga con Yape o Plin.
 */
export function validarCobroPresencial(
  datos: CobroSolicitado,
  exigirMonto: (monto: Monto) => void,
  leerMonto = (texto: string) => Monto.crear(texto),
  exacto?: MontoExacto,
): Cobro {
  return ejecutarValidacion(datos, exigirMonto, leerMonto, {
    exacto,
    estrictoConEvidencia: true,
  });
}
