import { Injectable } from '@nestjs/common';
import {
  type EstadoDelTurno,
  ConsultarCanchasDelRangoUseCase,
} from '../../../disponibilidad/api-disponibilidad';
import type {
  CanchasDelTurno,
  CanchasParaReubicar,
  MotivoDeNoDisponible,
  TurnoParaReubicar,
} from '../../aplicacion/canchas-para-reubicar.port';

/** Los estados del turno que impiden usar la cancha. `DISPONIBLE` y `YA_EMPEZO` (nada la ocupa) sirven. */
const NO_SIRVE: Partial<Record<EstadoDelTurno, MotivoDeNoDisponible>> = {
  PENDIENTE: 'OCUPADA',
  OCUPADO: 'OCUPADA',
  MANTENIMIENTO: 'EN_MANTENIMIENTO',
  SIN_LUZ: 'SIN_LUZ',
};

/**
 * Pregunta a disponibilidad cómo están las canchas del tipo en el rango exacto de la reserva, con
 * las mismas reglas del mapa que ve el jugador: operativas, sin bloqueo que lo toque (aunque sea
 * en parte), con luz si llega a la noche y sin otra reserva. Un turno que ya empezó cuenta como
 * libre si nada lo ocupa. No depende de la cuadrícula de hoy: sirve aunque el horario o la
 * duración del turno hayan cambiado después de hacerse la reserva.
 */
@Injectable()
export class MapaCanchasParaReubicarAdapter implements CanchasParaReubicar {
  constructor(private readonly delRango: ConsultarCanchasDelRangoUseCase) {}

  async delTurno(turno: TurnoParaReubicar): Promise<CanchasDelTurno> {
    const { necesitaLuz, canchas } = await this.delRango.ejecutar(turno);
    return {
      necesitaLuz,
      canchas: canchas.map(({ estado, ...cancha }) => ({
        ...cancha,
        noDisponible: NO_SIRVE[estado] ?? null,
      })),
    };
  }
}
