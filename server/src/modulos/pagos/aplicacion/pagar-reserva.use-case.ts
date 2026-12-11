import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import {
  type AperturaDelCobro,
  type PedidoDePago,
  decidirApertura,
} from '../dominio/apertura-del-cobro';
import type { AvisosDePago } from './avisos-de-pago.port';
import { type ResultadoDelPago, cobrarIntento } from './cobrar-intento';
import type { CuentasDePago } from './cuentas-de-pago.port';
import { generarQr } from './generar-qr';
import type { OrdenesConQr } from './ordenes-con-qr.port';
import type { Pagador, PasarelaDePagos } from './pasarela-de-pagos.port';

export type { ResultadoDelPago } from './cobrar-intento';

export interface DependenciasDelPago {
  cuentas: CuentasDePago;
  ordenes: OrdenesConQr;
  pasarela: Pick<
    PasarelaDePagos,
    'cobrar' | 'crearOrden' | 'largoMaximoDelCorreo'
  >;
  avisos: AvisosDePago;
  reloj: Reloj;
  /** La versión vigente de las condiciones que acepta quien paga. */
  version: string;
  /** Si el entorno permite pagar con QR; activado por defecto. */
  pagoConQr?: boolean;
}

/**
 * El titular paga en línea una parte de su reserva. El cobro queda guardado en curso antes de
 * pedirlo a la pasarela, así que un doble envío no cobra dos veces.
 */
export class PagarReservaUseCase {
  constructor(private readonly d: DependenciasDelPago) {}

  async ejecutar(
    titularId: number,
    codigo: string,
    pedido: PedidoDePago,
  ): Promise<ResultadoDelPago> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const ahora = this.d.reloj.ahora();
    const { apertura, intentoId, pagador } = await this.d.cuentas.abrir(
      { titularId, codigo, ahora, version: this.d.version },
      (situacion, correoDeLaCuenta) =>
        decidirApertura(situacion, pedido, {
          ahora,
          versionVigente: this.d.version,
          correoDeLaCuenta,
          largoMaximoDelCorreo: this.d.pasarela.largoMaximoDelCorreo,
          pagoConQr: this.d.pagoConQr,
        }),
    );
    const resuelto =
      apertura.tipo === 'COBRAR' && intentoId
        ? await this.cobrar({
            codigo,
            apertura,
            intentoId,
            pagador,
            pedido,
            ahora,
          })
        : CONFIRMADA_CON_CREDITO(codigo);
    await avisarResultado(this.d.avisos, resuelto, titularId);
    return resuelto;
  }

  private cobrar(abierto: CobroAbierto) {
    const { codigo, apertura, intentoId, pagador, pedido, ahora } = abierto;
    const cobro = {
      intentoId,
      codigoDeReserva: codigo,
      monto: apertura.monto,
      token: pedido.token,
      pagador: { ...pagador, correo: apertura.correo },
    };
    if (apertura.medio === 'BILLETERA')
      return generarQr(this.d, {
        ...cobro,
        venceEn: apertura.venceEn ?? plazoPorDefecto(ahora),
      });
    return cobrarIntento(this.d, {
      ...cobro,
      medio: apertura.medio,
      dispositivo: pedido.dispositivo ?? null,
    });
  }
}

// Una reserva web siempre tiene su plazo; sin él, el QR vence a los 15 minutos por defecto.
const plazoPorDefecto = (ahora: Date) =>
  new Date(ahora.getTime() + 15 * 60_000);

/** Lo que deja abierto un cobro: con QR, la orden por escanear; con tarjeta o Yape, el cargo. */
interface CobroAbierto {
  codigo: string;
  apertura: Extract<AperturaDelCobro, { tipo: 'COBRAR' }>;
  intentoId: number;
  pagador: Pagador;
  pedido: PedidoDePago;
  ahora: Date;
}

const CONFIRMADA_CON_CREDITO = (codigo: string): ResultadoDelPago => ({
  codigo,
  estado: 'CONFIRMADA',
  aprobado: true,
  mensaje: null,
  pideAutenticacion: false,
});

/** Avisa la reserva confirmada o la que venció tras un cobro rechazado fuera de plazo. */
export async function avisarResultado(
  avisos: AvisosDePago,
  { codigo, estado }: Pick<ResultadoDelPago, 'codigo' | 'estado'>,
  titularId: number,
): Promise<void> {
  if (estado === 'CONFIRMADA') await avisos.reservaPagada(codigo, titularId);
  if (estado === 'EXPIRADA') await avisos.reservaVencida(codigo, titularId);
}
