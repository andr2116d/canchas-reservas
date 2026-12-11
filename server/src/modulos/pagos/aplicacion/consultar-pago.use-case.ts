import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import {
  MAXIMO_CON_QR,
  MAXIMO_DE_COBROS,
  MAXIMO_POR_COBRO_CON_YAPE,
  MINIMO_CON_QR,
  creditoAplicable,
  porPagar,
} from '../dominio/plan-de-pago';
import { MAXIMO_DE_BOLETA_SIN_DOCUMENTO } from '../dominio/boleta-sin-documento';
import type { CuentasDePago, RangoDeLaRegla } from './cuentas-de-pago.port';
import type { OrdenesConQr } from './ordenes-con-qr.port';
import type { PasarelaDePagos } from './pasarela-de-pagos.port';

export interface VistaDelPago {
  codigo: string;
  invitada?: true;
  estado: string;
  precio: string;
  adelanto: string;
  pagado: string;
  /** El crédito que se usará al pagar. */
  credito: string;
  /** Lo que falta para completar cada opción, con el crédito ya descontado. */
  falta: { ADELANTO: string; TOTAL: string };
  cobrosAprobados: number;
  maximoDeCobros: number;
  maximoConYape: string;
  boletaSinDocumentoHasta: string;
  /** Lo que se puede pagar con QR en una parte, que va al final y completa lo que falta. */
  conQr: { minimo: string; maximo: string };
  /** Si hay un QR esperando que se escanee: cuánto y hasta cuándo. */
  qrEnCurso: { monto: string; venceEn: Date | null } | null;
  venceEn: Date | null;
  condiciones: {
    version: string;
    aceptarTerminos: boolean;
    regla: RangoDeLaRegla[];
  };
  modo: PasarelaDePagos['modo'];
  /** El correo de la cuenta, para crear los tokens de la pasarela sin volver a pedirlo. */
  correo: string;
  /** El largo máximo del correo que acepta la pasarela; si el de la cuenta lo pasa, se pide otro. */
  largoMaximoDelCorreo: number | null;
  /** Lo público de la pasarela para crear los tokens en el navegador. */
  credenciales: PasarelaDePagos['credenciales'];
}

/** Lo que el titular ve antes de pagar su reserva en línea. */
export class ConsultarPagoUseCase {
  constructor(
    private readonly cuentas: Pick<CuentasDePago, 'paraPagar'>,
    private readonly pasarela: Pick<
      PasarelaDePagos,
      'modo' | 'credenciales' | 'largoMaximoDelCorreo'
    >,
    private readonly version: string,
    private readonly ordenes: Pick<OrdenesConQr, 'deLaReserva'>,
  ) {}

  async ejecutar(titularId: number, codigo: string): Promise<VistaDelPago> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const reserva = await this.cuentas.paraPagar(titularId, codigo);
    if (!reserva) throw new ReservaNoEncontradaError();
    const credito = creditoAplicable(
      reserva.creditoDisponible,
      reserva,
      reserva.pagado,
    );
    const conCredito = Monto.desdeCentimos(
      reserva.pagado.centimos + credito.centimos,
    );
    const falta = (objetivo: 'ADELANTO' | 'TOTAL') =>
      porPagar(objetivo, reserva, conCredito).enSoles();
    const qr = await this.ordenes.deLaReserva(titularId, codigo);
    return {
      codigo: reserva.codigo,
      estado: reserva.estado,
      ...(reserva.invitada && { invitada: true as const }),
      precio: reserva.precio.enSoles(),
      adelanto: reserva.adelanto.enSoles(),
      pagado: reserva.pagado.enSoles(),
      credito: credito.enSoles(),
      falta: { ADELANTO: falta('ADELANTO'), TOTAL: falta('TOTAL') },
      cobrosAprobados: reserva.cobrosAprobados,
      maximoDeCobros: MAXIMO_DE_COBROS,
      maximoConYape: MAXIMO_POR_COBRO_CON_YAPE.enSoles(),
      boletaSinDocumentoHasta: MAXIMO_DE_BOLETA_SIN_DOCUMENTO.enSoles(),
      conQr: {
        minimo: MINIMO_CON_QR.enSoles(),
        maximo: MAXIMO_CON_QR.enSoles(),
      },
      qrEnCurso: qr?.codigoDeOrden
        ? { monto: qr.monto.enSoles(), venceEn: qr.venceEn }
        : null,
      venceEn: reserva.venceEn,
      condiciones: {
        version: this.version,
        aceptarTerminos: reserva.versionDeLaCuenta !== this.version,
        regla: reserva.regla,
      },
      modo: this.pasarela.modo,
      correo: reserva.correo,
      largoMaximoDelCorreo: this.pasarela.largoMaximoDelCorreo,
      credenciales: this.pasarela.credenciales,
    };
  }
}
