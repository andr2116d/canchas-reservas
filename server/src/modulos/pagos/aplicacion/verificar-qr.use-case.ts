import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import type { AvisosDePago } from './avisos-de-pago.port';
import { type ResultadoDelPago, guardarRespuesta } from './cobrar-intento';
import type { CuentasDePago } from './cuentas-de-pago.port';
import { SIN_QR } from './generar-qr';
import type { OrdenesConQr, QrEnCurso } from './ordenes-con-qr.port';
import type { PasarelaDePagos } from './pasarela-de-pagos.port';
import { avisarResultado } from './pagar-reserva.use-case';

const QR_VENCIDO = 'El QR venció sin pagarse. No se cobró nada.';
// La pasarela vence la orden con la reserva; si después de esto aún no lo dice, no se pagó.
const MINUTOS_DE_GRACIA = 15;
// Lo que tarda como mucho crear la orden: un cobro con QR sin orden pasado esto quedó a medias.
const MINUTOS_PARA_CREAR_LA_ORDEN = 2;

export interface DependenciasDeLaVerificacion {
  cuentas: CuentasDePago;
  ordenes: OrdenesConQr;
  pasarela: Pick<PasarelaDePagos, 'consultarOrden'>;
  avisos: AvisosDePago;
  reloj: Reloj;
}

const pasaron = (desde: Date, minutos: number, ahora: Date) =>
  ahora.getTime() > desde.getTime() + minutos * 60_000;

/**
 * Pregunta a la pasarela si se pagó el QR en curso: si se pagó, guarda el pago y confirma; si
 * venció, lo rechaza sin cobrar. Lo piden la pantalla mientras espera, el aviso de la pasarela y la
 * tarea de cada minuto; un QR ya resuelto no cambia.
 */
export class VerificarQrUseCase {
  constructor(private readonly d: DependenciasDeLaVerificacion) {}

  async deLaReserva(
    titularId: number,
    codigo: string,
  ): Promise<ResultadoDelPago> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const qr = await this.d.ordenes.deLaReserva(titularId, codigo);
    if (qr) return this.revisar(qr);
    const reserva = await this.d.cuentas.paraPagar(titularId, codigo);
    if (!reserva) throw new ReservaNoEncontradaError();
    const estado =
      reserva.estado === 'CONFIRMADA' || reserva.estado === 'EXPIRADA'
        ? reserva.estado
        : 'PENDIENTE_DE_PAGO';
    return { ...sinCambios(codigo), estado };
  }

  async deLaOrden(codigoDeOrden: string): Promise<void> {
    const qr = await this.d.ordenes.deLaOrden(codigoDeOrden);
    if (qr) await this.revisar(qr);
  }

  /** Revisa todos los QR en curso; devuelve cuántos quedaron resueltos. */
  async enCurso(): Promise<number> {
    let resueltos = 0;
    for (const qr of await this.d.ordenes.enCurso()) {
      const resultado = await this.revisar(qr);
      if (!resultado.esperaQr) resueltos += 1;
    }
    return resueltos;
  }

  private async revisar(qr: QrEnCurso): Promise<ResultadoDelPago> {
    const ahora = this.d.reloj.ahora();
    const respuesta = await this.respuestaDeLaPasarela(qr, ahora);
    if (!respuesta)
      return { ...sinCambios(qr.codigoDeReserva), esperaQr: true };
    const { titularId, ...resuelto } = await guardarRespuesta(
      this.d.cuentas,
      qr.intentoId,
      { ...respuesta, ahora },
    );
    await avisarResultado(this.d.avisos, resuelto, titularId);
    return { ...resuelto, pideAutenticacion: false, esperaQr: false };
  }

  /** Pagado, vencido o, si aún no se sabe, `undefined`: el QR sigue esperando. */
  private async respuestaDeLaPasarela(qr: QrEnCurso, ahora: Date) {
    if (!qr.codigoDeOrden)
      return pasaron(qr.creadoEn, MINUTOS_PARA_CREAR_LA_ORDEN, ahora)
        ? { aprobado: false as const, mensaje: SIN_QR }
        : undefined;
    const estado = await this.d.pasarela
      .consultarOrden(qr.codigoDeOrden)
      .catch(() => undefined);
    if (estado === 'PAGADA')
      return { aprobado: true as const, codigoDeCargo: null };
    const vencido =
      estado === 'VENCIDA' ||
      (!!qr.venceEn && pasaron(qr.venceEn, MINUTOS_DE_GRACIA, ahora));
    return vencido
      ? { aprobado: false as const, mensaje: QR_VENCIDO }
      : undefined;
  }
}

const sinCambios = (codigo: string): ResultadoDelPago => ({
  codigo,
  estado: 'PENDIENTE_DE_PAGO',
  aprobado: false,
  mensaje: null,
  pideAutenticacion: false,
  esperaQr: false,
});
