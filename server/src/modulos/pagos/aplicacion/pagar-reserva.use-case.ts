import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import {
  type PedidoDePago,
  decidirApertura,
} from '../dominio/apertura-del-cobro';
import type { AvisosDePago } from './avisos-de-pago.port';
import { type ResultadoDelPago, cobrarIntento } from './cobrar-intento';
import type { CuentasDePago } from './cuentas-de-pago.port';
import type { PasarelaDePagos } from './pasarela-de-pagos.port';

export type { ResultadoDelPago } from './cobrar-intento';

export interface DependenciasDelPago {
  cuentas: CuentasDePago;
  pasarela: Pick<PasarelaDePagos, 'cobrar' | 'largoMaximoDelCorreo'>;
  avisos: AvisosDePago;
  reloj: Reloj;
  /** La versión vigente de las condiciones que acepta quien paga. */
  version: string;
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
        }),
    );
    const resuelto =
      apertura.tipo === 'COBRAR' && intentoId
        ? await cobrarIntento(this.d, {
            intentoId,
            codigoDeReserva: codigo,
            monto: apertura.monto,
            medio: apertura.medio,
            token: pedido.token,
            pagador: { ...pagador, correo: apertura.correo },
            dispositivo: pedido.dispositivo ?? null,
          })
        : CONFIRMADA_CON_CREDITO(codigo);
    await avisarResultado(this.d.avisos, resuelto, titularId);
    return resuelto;
  }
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
