import type {
  TurnoDelLocal,
  TurnosDelLocal,
} from '../../../src/modulos/reservas/aplicacion/turnos-del-local.port';

/** Turnos que la prueba arma a mano; los de una cancha y fecha salen en orden de hora. */
export class TurnosDelLocalDePrueba implements TurnosDelLocal {
  readonly turnos: TurnoDelLocal[] = [];

  delDia(
    canchaId: number,
    fecha: string,
  ): Promise<TurnoDelLocal[] | undefined> {
    const delDia = this.turnos
      .filter((turno) => turno.cancha.id === canchaId && turno.fecha === fecha)
      .sort((a, b) => a.desde.localeCompare(b.desde));
    return Promise.resolve(delDia.length > 0 ? delDia : undefined);
  }
}
