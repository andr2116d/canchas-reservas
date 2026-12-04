import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { ContarHechosUseCase } from '../../aplicacion/contar-hechos.use-case';

// Cada 30 segundos: el turno separado y el check-in llegan casi al momento.
const CADA = 30_000;

/** Cuenta al jugador lo pendiente; una vuelta no empieza mientras la anterior sigue. */
@Injectable()
export class MensajesAlJugadorTarea {
  private readonly registro = new Logger('MensajesAlJugador');
  private enCurso = false;

  constructor(private readonly contar: ContarHechosUseCase) {}

  @Interval('mensajes-al-jugador', CADA)
  async ejecutar(): Promise<void> {
    if (this.enCurso) return;
    this.enCurso = true;
    try {
      await this.contar.ejecutar();
    } catch (error) {
      this.registro.error(
        'No se pudieron enviar los mensajes al jugador.',
        error,
      );
    } finally {
      this.enCurso = false;
    }
  }
}
