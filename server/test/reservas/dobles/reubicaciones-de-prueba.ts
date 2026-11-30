import type {
  CanchasDelTurno,
  CanchasParaReubicar,
  TurnoParaReubicar,
} from '../../../src/modulos/reservas/aplicacion/canchas-para-reubicar.port';
import type {
  PedidoDeReubicacion,
  RegistroDeReubicaciones,
  ReservaParaReubicar,
} from '../../../src/modulos/reservas/aplicacion/reubicar-reserva.use-case';
import { ReservaNoEncontradaError } from '../../../src/modulos/reservas/dominio/reserva-no-encontrada.error';
import type { ReservaExpirada } from '../../../src/modulos/reservas/dominio/reserva.repository';

/** Una sola reserva en memoria: guarda cada pedido que `exigir` deja pasar. */
export class RegistroDeReubicacionesDePrueba implements RegistroDeReubicaciones {
  readonly pedidos: PedidoDeReubicacion[] = [];

  constructor(
    public reserva: ReservaParaReubicar | undefined,
    private readonly vencidas: ReservaExpirada[] = [],
  ) {}

  buscar(codigo: string) {
    return Promise.resolve(
      this.reserva?.codigo === codigo ? this.reserva : undefined,
    );
  }

  reubicar(
    codigo: string,
    pedido: PedidoDeReubicacion,
    exigir: (reserva: ReservaParaReubicar) => void,
  ) {
    const reserva = this.reserva;
    if (reserva?.codigo !== codigo)
      return Promise.reject(new ReservaNoEncontradaError());
    try {
      exigir(reserva);
    } catch (error) {
      return Promise.reject(error as Error);
    }
    this.pedidos.push(pedido);
    return Promise.resolve({
      codigo,
      titularId: reserva.titularId,
      canchaAnterior: reserva.cancha.nombre,
      canchaNueva: `Cancha ${pedido.canchaId}`,
      reubicadaEn: pedido.reubicadaEn,
      vencidas: this.vencidas,
    });
  }
}

/** Lo que la disponibilidad dice de las canchas del tipo para el turno pedido. */
export class CanchasParaReubicarDePrueba implements CanchasParaReubicar {
  readonly pedidos: TurnoParaReubicar[] = [];

  constructor(public respuesta: CanchasDelTurno) {}

  delTurno(turno: TurnoParaReubicar) {
    this.pedidos.push(turno);
    return Promise.resolve(this.respuesta);
  }
}
