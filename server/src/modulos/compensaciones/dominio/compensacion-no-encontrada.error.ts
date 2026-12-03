import { NoEncontradoError } from '../../../compartido/dominio/dominio.error';

/** La reserva no existe o no tiene una cancelación con algo que devolver o acreditar. */
export class CompensacionNoEncontradaError extends NoEncontradoError {
  constructor() {
    super('No se encontró una compensación para esa reserva.');
  }
}
