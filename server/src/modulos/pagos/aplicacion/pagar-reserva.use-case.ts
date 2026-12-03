import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import {
  type PedidoDePago,
  decidirApertura,
  decidirResultado,
} from '../dominio/apertura-del-cobro';
import type { AvisosDePago } from './avisos-de-pago.port';
import type {
  AperturaGuardada,
  CobroResuelto,
  CuentasDePago,
} from './cuentas-de-pago.port';
import type { PasarelaDePagos } from './pasarela-de-pagos.port';

export interface ResultadoDelPago {
  codigo: string;
  estado: CobroResuelto['estado'];
  aprobado: boolean;
  mensaje: string | null;
}

export interface DependenciasDelPago {
  cuentas: CuentasDePago;
  pasarela: Pick<PasarelaDePagos, 'cobrar'>;
  avisos: AvisosDePago;
  reloj: Reloj;
  /** La versión vigente de las condiciones que acepta quien paga. */
  version: string;
}

const SIN_RESPUESTA =
  'No pudimos confirmar el pago. Revisa tu reserva en unos minutos: no se cobra dos veces.';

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
    const guardada = await this.d.cuentas.abrir(
      { titularId, codigo, ahora, version: this.d.version },
      (situacion) =>
        decidirApertura(situacion, pedido, {
          ahora,
          versionVigente: this.d.version,
        }),
    );
    const resuelto = guardada.intentoId
      ? await this.cobrar(codigo, pedido.token, guardada)
      : {
          codigo,
          estado: 'CONFIRMADA' as const,
          aprobado: true,
          mensaje: null,
        };
    await avisarResultado(this.d.avisos, resuelto, guardada.titularId);
    return resuelto;
  }

  private async cobrar(
    codigo: string,
    token: string,
    { apertura, intentoId, pagador }: AperturaGuardada,
  ): Promise<ResultadoDelPago> {
    if (apertura.tipo !== 'COBRAR' || !intentoId)
      throw new Error('La apertura no pide un cobro.');
    const respuesta = await this.d.pasarela
      .cobrar({
        intentoId,
        codigoDeReserva: codigo,
        monto: apertura.monto,
        medio: apertura.medio,
        token,
        pagador,
      })
      .catch(() => {
        throw new ConflictoError(SIN_RESPUESTA, {});
      });
    const ahora = this.d.reloj.ahora();
    const { titularId: _titular, ...resuelto } = await this.d.cuentas.resolver(
      intentoId,
      { ...respuesta, ahora },
      (situacion, cobro) =>
        decidirResultado(situacion, cobro, {
          aprobado: respuesta.aprobado,
          ahora,
        }),
    );
    return resuelto;
  }
}

/** Avisa la reserva confirmada o la que venció tras un cobro rechazado fuera de plazo. */
export async function avisarResultado(
  avisos: AvisosDePago,
  { codigo, estado }: Pick<ResultadoDelPago, 'codigo' | 'estado'>,
  titularId: number,
): Promise<void> {
  if (estado === 'CONFIRMADA') await avisos.reservaPagada(codigo, titularId);
  if (estado === 'EXPIRADA') await avisos.reservaVencida(codigo, titularId);
}
