import type { RegistroDeCancelaciones } from '../../../src/modulos/reservas/aplicacion/registro-de-cancelaciones.port';
import type {
  DecisionDeCancelacion,
  ReservaParaCancelar,
} from '../../../src/modulos/reservas/dominio/cancelacion-del-jugador';
import { ReservaNoEncontradaError } from '../../../src/modulos/reservas/dominio/reserva-no-encontrada.error';

type ReservaEnMemoria = ReservaParaCancelar & {
  codigo: string;
  titularId: number;
};

/** Reservas en memoria que se cancelan como en la base: quedan canceladas con su decisión. */
export class RegistroDeCancelacionesDePrueba implements RegistroDeCancelaciones {
  readonly canceladas: (DecisionDeCancelacion & {
    codigo: string;
    canceladaEn: Date;
  })[] = [];

  constructor(readonly reservas: ReservaEnMemoria[] = []) {}

  delTitular(titularId: number, codigo: string) {
    return Promise.resolve(this.buscar(titularId, codigo));
  }

  cancelar(
    titularId: number,
    codigo: string,
    canceladaEn: Date,
    decidir: (reserva: ReservaParaCancelar) => DecisionDeCancelacion,
  ) {
    const reserva = this.buscar(titularId, codigo);
    if (!reserva) return Promise.reject(new ReservaNoEncontradaError());
    try {
      const decision = decidir(reserva);
      reserva.estado = 'CANCELADA';
      this.canceladas.push({ ...decision, codigo, canceladaEn });
      return Promise.resolve(decision);
    } catch (error) {
      return Promise.reject(error as Error);
    }
  }

  private buscar(titularId: number, codigo: string) {
    return this.reservas.find(
      (r) => r.codigo === codigo && r.titularId === titularId,
    );
  }
}
