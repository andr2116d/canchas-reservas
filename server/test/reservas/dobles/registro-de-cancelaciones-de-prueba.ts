import type { RegistroDeCancelaciones } from '../../../src/modulos/reservas/aplicacion/registro-de-cancelaciones.port';
import type {
  DecisionDeCancelacion,
  ReservaParaCancelar,
} from '../../../src/modulos/reservas/dominio/cancelacion-del-jugador';
import { ReservaNoEncontradaError } from '../../../src/modulos/reservas/dominio/reserva-no-encontrada.error';

type ReservaEnMemoria = ReservaParaCancelar & {
  codigo: string;
  titularId: number;
  cliente?: string;
  cancha?: string;
  fin?: Date;
};

/** Reservas en memoria que se cancelan como en la base: quedan canceladas con su decisión. */
export class RegistroDeCancelacionesDePrueba implements RegistroDeCancelaciones {
  readonly canceladas: (DecisionDeCancelacion & {
    codigo: string;
    canceladaEn: Date;
    canceladaPorId: number;
  })[] = [];

  constructor(readonly reservas: ReservaEnMemoria[] = []) {}

  delTitular(titularId: number, codigo: string) {
    return Promise.resolve(this.delCodigo(codigo, titularId));
  }

  async cancelar(
    titularId: number,
    codigo: string,
    canceladaEn: Date,
    decidir: (reserva: ReservaParaCancelar) => DecisionDeCancelacion,
  ) {
    const reserva = this.delCodigo(codigo, titularId);
    return (await this.cancelarLa(reserva, titularId, canceladaEn, decidir))
      .decision;
  }

  buscar(codigo: string) {
    const reserva = this.delCodigo(codigo);
    return Promise.resolve(
      reserva && {
        cliente: 'Cliente de prueba',
        cancha: 'Cancha 1',
        fin: new Date(reserva.inicio.getTime() + 3_600_000),
        ...reserva,
      },
    );
  }

  cancelarEnRecepcion(
    codigo: string,
    canceladaPorId: number,
    canceladaEn: Date,
    decidir: (reserva: ReservaParaCancelar) => DecisionDeCancelacion,
  ) {
    return this.cancelarLa(
      this.delCodigo(codigo),
      canceladaPorId,
      canceladaEn,
      decidir,
    );
  }

  private cancelarLa(
    reserva: ReservaEnMemoria | undefined,
    canceladaPorId: number,
    canceladaEn: Date,
    decidir: (reserva: ReservaParaCancelar) => DecisionDeCancelacion,
  ) {
    if (!reserva) return Promise.reject(new ReservaNoEncontradaError());
    try {
      const decision = decidir(reserva);
      reserva.estado = 'CANCELADA';
      this.canceladas.push({
        ...decision,
        codigo: reserva.codigo,
        canceladaEn,
        canceladaPorId,
      });
      return Promise.resolve({ decision, titularId: reserva.titularId });
    } catch (error) {
      return Promise.reject(error as Error);
    }
  }

  private delCodigo(codigo: string, titularId?: number) {
    return this.reservas.find(
      (r) =>
        r.codigo === codigo &&
        (titularId === undefined || r.titularId === titularId),
    );
  }
}
