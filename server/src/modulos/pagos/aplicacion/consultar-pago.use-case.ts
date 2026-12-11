import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import {
  MAXIMO_CON_QR,
  MAXIMO_POR_COBRO_CON_YAPE,
  MINIMO_CON_QR,
  creditoAplicable,
  maximoDeCobros,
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
  /** Lo que se puede pagar con QR en una parte, o nulo si el QR está desactivado en este entorno. */
  conQr: { minimo: string; maximo: string } | null;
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

export interface DependenciasDeConsulta {
  cuentas: Pick<CuentasDePago, 'paraPagar'>;
  pasarela: Pick<
    PasarelaDePagos,
    'modo' | 'credenciales' | 'largoMaximoDelCorreo'
  >;
  version: string;
  ordenes: Pick<OrdenesConQr, 'deLaReserva'>;
  pagoConQr?: boolean;
}

/** Lo que el titular ve antes de pagar su reserva en línea. */
export class ConsultarPagoUseCase {
  constructor(private readonly d: DependenciasDeConsulta) {}

  async ejecutar(titularId: number, codigo: string): Promise<VistaDelPago> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const reserva = await this.d.cuentas.paraPagar(titularId, codigo);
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
    const qr = await this.d.ordenes.deLaReserva(titularId, codigo);
    const pagoConQr = this.d.pagoConQr ?? true;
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
      maximoDeCobros: maximoDeCobros(pagoConQr),
      maximoConYape: MAXIMO_POR_COBRO_CON_YAPE.enSoles(),
      boletaSinDocumentoHasta: MAXIMO_DE_BOLETA_SIN_DOCUMENTO.enSoles(),
      conQr: pagoConQr
        ? { minimo: MINIMO_CON_QR.enSoles(), maximo: MAXIMO_CON_QR.enSoles() }
        : null,
      qrEnCurso: qr?.codigoDeOrden
        ? { monto: qr.monto.enSoles(), venceEn: qr.venceEn }
        : null,
      venceEn: reserva.venceEn,
      condiciones: {
        version: this.d.version,
        aceptarTerminos: reserva.versionDeLaCuenta !== this.d.version,
        regla: reserva.regla,
      },
      modo: this.d.pasarela.modo,
      correo: reserva.correo,
      largoMaximoDelCorreo: this.d.pasarela.largoMaximoDelCorreo,
      credenciales: this.d.pasarela.credenciales,
    };
  }
}
