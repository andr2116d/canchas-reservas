import { ReservaNoEncontradaError } from '../../../src/compartido/dominio/reserva-no-encontrada.error';
import type {
  OrdenesConQr,
  QrEnCurso,
} from '../../../src/modulos/pagos/aplicacion/ordenes-con-qr.port';
import type { OrdenCreada } from '../../../src/modulos/pagos/aplicacion/pasarela-de-pagos.port';
import type {
  CuentasDePagoEnMemoria,
  IntentoEnMemoria,
} from './cuentas-de-pago-en-memoria';

/** Los QR en curso sobre los intentos de las cuentas en memoria. */
export class OrdenesConQrEnMemoria implements OrdenesConQr {
  constructor(private readonly cuentas: CuentasDePagoEnMemoria) {}

  guardar(intentoId: number, orden: OrdenCreada): Promise<void> {
    const intento = this.cuentas.intentos.find(({ id }) => id === intentoId);
    if (intento?.estado === 'EN_CURSO' && intento.medio === 'BILLETERA') {
      intento.codigoDeOrden = orden.codigoDeOrden;
      intento.qr = orden.qr;
    }
    return Promise.resolve();
  }

  deLaReserva(titularId: number, codigo: string) {
    const reserva = this.cuentas.reservas.find(
      (r) => r.codigo === codigo && r.titularId === titularId,
    );
    if (!reserva) throw new ReservaNoEncontradaError();
    return Promise.resolve(
      this.qrs().find((qr) => qr.codigoDeReserva === codigo),
    );
  }

  deLaOrden(codigoDeOrden: string) {
    return Promise.resolve(
      this.qrs().find((qr) => qr.codigoDeOrden === codigoDeOrden),
    );
  }

  enCurso() {
    return Promise.resolve(this.qrs());
  }

  private qrs(): QrEnCurso[] {
    return this.cuentas.intentos
      .filter(
        ({ estado, medio }) => estado === 'EN_CURSO' && medio === 'BILLETERA',
      )
      .map((intento) => this.aQr(intento));
  }

  private aQr(intento: IntentoEnMemoria): QrEnCurso {
    const reserva = this.cuentas.reservas.find(
      ({ codigo }) => codigo === intento.codigo,
    )!;
    return {
      intentoId: intento.id,
      codigoDeReserva: intento.codigo,
      titularId: reserva.titularId,
      codigoDeOrden: intento.codigoDeOrden ?? null,
      qr: intento.qr ?? null,
      monto: intento.monto,
      creadoEn: intento.creadoEn,
      venceEn: reserva.venceEn,
    };
  }
}
