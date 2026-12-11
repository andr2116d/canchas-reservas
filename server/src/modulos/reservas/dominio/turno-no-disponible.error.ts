import { ConflictoError } from '../../../compartido/dominio/dominio.error';

/** El turno pedido no se puede separar: no existe, ya no está libre u otra persona lo ganó. */
export class TurnoNoDisponibleError extends ConflictoError {
  constructor(
    mensaje = 'Este turno ya no está libre. Elige otro.',
    datos?: Record<string, unknown>,
  ) {
    super(mensaje, {}, datos);
  }
}
