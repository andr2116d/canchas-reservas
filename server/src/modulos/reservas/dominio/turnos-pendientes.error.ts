import { ConflictoError } from '../../../compartido/dominio/dominio.error';

const turnos = (cantidad: number) =>
  cantidad === 1 ? '1 turno' : `${cantidad} turnos`;

/** Sin pagar, una cuenta no retiene más turnos que el tope de turnos por reserva, sumando todas. */
export class TurnosPendientesError extends ConflictoError {
  constructor(tope: number, enEspera: number) {
    super(
      `Sin pagar, una cuenta puede retener hasta ${turnos(tope)} a la vez y esta ya tiene ${enEspera}. Paga una reserva o espera a que venza para separar más.`,
      {},
    );
  }
}
