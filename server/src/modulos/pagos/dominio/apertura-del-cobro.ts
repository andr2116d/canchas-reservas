import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import type { DocumentoIdentidad } from '../../../compartido/dominio/documento-identidad.value-object';
import { comprobarComprobante, type EntradaDeBoletaIdentificada } from './comprobante-elegido';
import { correoDelPago } from './correo-del-pago';
import {
  type EntradaDeFactura,
  type FacturaPedida,
  reglasDeLaFactura,
} from './factura-pedida';
import {
  type MedioEnLinea,
  type MontosDeLaReserva,
  type ObjetivoDelPago,
  QR_NO_DISPONIBLE,
  conceptosDeLaParte,
  creditoAplicable,
  estadoTrasElPago,
  porPagar,
  validarParte,
} from './plan-de-pago';

/** La reserva y lo pagado al momento de pedir un cobro, leídos con la reserva bloqueada. */
export interface SituacionDelPago extends MontosDeLaReserva {
  estado: string;
  invitada?: boolean;
  canal: 'WEB' | 'RECEPCION';
  venceEn: Date | null;
  pagado: Monto;
  cobrosAprobados: number;
  creditoDisponible: Monto;
}

/** Lo que envía quien paga: qué completa, con qué medio, cuánto y el token de la pasarela. */
export interface PedidoDePago {
  objetivo: ObjetivoDelPago;
  medio: MedioEnLinea;
  monto: string;
  token: string;
  aceptaCondiciones: boolean;
  versionDeCondiciones: string;
  /** La huella del dispositivo para que el banco verifique la tarjeta, si la pasarela la usa. */
  dispositivo?: string;
  /** Otro correo solo para este pago, si el de la cuenta no sirve a la pasarela. */
  correo?: string;
  /** Si el comprobante debe ser una factura a una empresa; si no, es una boleta al titular. */
  factura?: EntradaDeFactura;
  boletaSinDocumento?: boolean;
  documentoDeBoleta?: EntradaDeBoletaIdentificada;
}

export type AperturaDelCobro =
  | {
      tipo: 'COBRAR';
      objetivo: ObjetivoDelPago;
      medio: MedioEnLinea;
      monto: Monto;
      credito: Monto;
      /** El correo con que se cobra. */
      correo: string;
      /** Hasta cuándo se retiene el turno: el QR vence con la reserva. */
      venceEn: Date | null;
      /** La empresa a la que va la factura; sin ella, la boleta es al titular. */
      factura: FacturaPedida | null;
      boletaSinDocumento?: true;
      documentoDeBoleta?: DocumentoIdentidad;
    }
  | {
      tipo: 'CONFIRMAR_CON_CREDITO';
      objetivo: ObjetivoDelPago;
      credito: Monto;
    };

// Lo que necesita quien paga para abrir su app y escanear el QR antes de que venza con la reserva.
const MINUTOS_PARA_ESCANEAR = 2;

const sumar = (a: Monto, b: Monto) =>
  Monto.desdeCentimos(a.centimos + b.centimos);

function exigirQueEspereElPago(situacion: SituacionDelPago, ahora: Date) {
  if (situacion.estado === 'PENDIENTE_DE_VALIDACION')
    throw new ConflictoError(
      'Ya hay un pago en curso de esta reserva. Espera su resultado.',
      {},
    );
  if (situacion.estado !== 'PENDIENTE_DE_PAGO' || situacion.canal !== 'WEB')
    throw new ConflictoError(
      'Esta reserva no tiene un pago en línea pendiente.',
      {},
    );
  if (situacion.venceEn && situacion.venceEn <= ahora)
    throw new ConflictoError('La reserva venció. Crea una nueva.', {});
}

function exigirTiempoParaEscanear(situacion: SituacionDelPago, ahora: Date) {
  const limite = ahora.getTime() + MINUTOS_PARA_ESCANEAR * 60_000;
  if (situacion.venceEn && situacion.venceEn.getTime() < limite)
    throw new ConflictoError(
      'Queda muy poco tiempo para pagar con QR. Paga esta parte con tarjeta o Yape.',
      {},
    );
}

/** La factura ya validada, con la dirección vacía como nula. */
function aFactura(validados: Record<string, unknown>): FacturaPedida {
  return {
    ruc: validados.facturaRuc as string,
    razonSocial: validados.facturaRazonSocial as string,
    direccion: (validados.facturaDireccion as string | null) ?? null,
  };
}

/** Valida el monto del pedido según lo que falta y el medio elegido. */
function validarMontoPedido(
  pedido: PedidoDePago,
  falta: Monto,
  cobrosAprobados: number,
  pagoConQr: boolean,
): Monto {
  if (falta.centimos === 0) return falta;
  const parte = Monto.crear(pedido.monto);
  if (!pagoConQr && pedido.medio === 'BILLETERA') return parte;
  validarParte({
    monto: parte,
    medio: pedido.medio,
    falta,
    cobrosAprobados,
    pagoConQr,
  });
  return parte;
}

/** Valida el medio, la aceptación, la parte, el token y el correo juntos; sin nada por cobrar, la parte es cero. */
function validarPedido(
  pedido: PedidoDePago,
  falta: Monto,
  situacion: {
    cobrosAprobados: number;
    correoDeLaCuenta: string;
    largoMaximoDelCorreo: number | null;
    pagoConQr: boolean;
  },
): { monto: Monto; correo: string; factura: FacturaPedida | null } {
  const { medio } = pedido;
  const { cobrosAprobados, correoDeLaCuenta, largoMaximoDelCorreo, pagoConQr } =
    situacion;
  const factura =
    pedido.factura && falta.centimos > 0
      ? reglasDeLaFactura(pedido.factura)
      : null;
  const validados = validarCampos({
    ...factura,
    medio: () => {
      if (!pagoConQr && medio === 'BILLETERA')
        throw new ValorInvalidoError(QR_NO_DISPONIBLE);
    },
    aceptaCondiciones: () => {
      if (!pedido.aceptaCondiciones)
        throw new ValorInvalidoError(
          'Acepta la regla de cancelación de esta reserva.',
        );
    },
    monto: () => validarMontoPedido(pedido, falta, cobrosAprobados, pagoConQr),
    token: () => {
      // Con QR no hay token: la orden la crea el server y quien paga solo la escanea.
      if (falta.centimos > 0 && medio !== 'BILLETERA' && !pedido.token.trim())
        throw new ValorInvalidoError('Vuelve a ingresar los datos del pago.');
    },
    correo: () =>
      falta.centimos > 0
        ? correoDelPago(correoDeLaCuenta, pedido.correo, largoMaximoDelCorreo)
        : correoDeLaCuenta,
  });
  const { monto, correo } = validados;
  return { monto, correo, factura: factura ? aFactura(validados) : null };
}

/**
 * Decide qué hacer con un pedido de pago: confirmar con el crédito si alcanza o cobrar la parte
 * a la pasarela. Exige aceptar la regla de cancelación en la versión vigente.
 */
export function decidirApertura(
  situacion: SituacionDelPago,
  pedido: PedidoDePago,
  contexto: {
    ahora: Date;
    versionVigente: string;
    correoDeLaCuenta: string;
    /** El tope de la pasarela; `null` si no tiene. */
    largoMaximoDelCorreo: number | null;
    /** Si el entorno permite pagar con QR; activado por defecto. */
    pagoConQr?: boolean;
  },
): AperturaDelCobro {
  exigirQueEspereElPago(situacion, contexto.ahora);
  if (
    pedido.aceptaCondiciones &&
    pedido.versionDeCondiciones !== contexto.versionVigente
  )
    throw new ConflictoError(
      'Las condiciones cambiaron. Recarga la página y revísalas.',
      {},
    );
  const { pagado, creditoDisponible, cobrosAprobados } = situacion;
  const credito = creditoAplicable(creditoDisponible, situacion, pagado);
  const { objetivo, medio } = pedido;
  const falta = porPagar(objetivo, situacion, sumar(pagado, credito));
  const { correoDeLaCuenta, largoMaximoDelCorreo, pagoConQr = true } = contexto;
  const { monto, correo, factura } = validarPedido(pedido, falta, {
    cobrosAprobados,
    correoDeLaCuenta,
    largoMaximoDelCorreo,
    pagoConQr,
  });
  if (falta.centimos === 0)
    return { tipo: 'CONFIRMAR_CON_CREDITO', objetivo, credito };
  if (medio === 'BILLETERA')
    exigirTiempoParaEscanear(situacion, contexto.ahora);
  const { venceEn } = situacion;
  return {
    tipo: 'COBRAR',
    objetivo,
    medio,
    monto,
    credito,
    correo,
    venceEn,
    factura,
    ...comprobarComprobante(pedido, monto, situacion.invitada === true),
  };
}

export interface ResultadoDelCobro {
  estado: 'CONFIRMADA' | 'PENDIENTE_DE_PAGO' | 'EXPIRADA';
  pagos: { concepto: 'ADELANTO' | 'SALDO'; monto: Monto }[];
}

/** Con la respuesta de la pasarela: qué pagos se guardan y en qué estado queda la reserva. */
export function decidirResultado(
  situacion: SituacionDelPago,
  cobro: { objetivo: ObjetivoDelPago; monto: Monto },
  respuesta: { aprobado: boolean; ahora: Date },
): ResultadoDelCobro {
  const pagos = respuesta.aprobado
    ? conceptosDeLaParte(cobro.monto, situacion, situacion.pagado)
    : [];
  const pagado = respuesta.aprobado
    ? sumar(situacion.pagado, cobro.monto)
    : situacion.pagado;
  const vencida = !!situacion.venceEn && situacion.venceEn <= respuesta.ahora;
  const estado = estadoTrasElPago({
    objetivo: cobro.objetivo,
    reserva: situacion,
    pagado,
    vencida,
  });
  return { estado, pagos };
}
