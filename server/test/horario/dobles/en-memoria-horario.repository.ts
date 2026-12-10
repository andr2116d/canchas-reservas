import type {
  DecidirHorario,
  HorarioRepository,
  VersionDeHorario,
} from '../../../src/modulos/horario/dominio/horario.repository';

/** Versiones del horario en memoria para probar casos de uso sin base de datos. */
export class EnMemoriaHorarioRepository implements HorarioRepository {
  readonly versiones: VersionDeHorario[] = [];
  /** Las reservas que quedaron fuera de cada versión guardada, en el mismo orden. */
  readonly fueraDeHorario: string[][] = [];

  vigente(): Promise<VersionDeHorario | undefined> {
    return Promise.resolve(this.versiones.at(-1));
  }

  historial(): Promise<VersionDeHorario[]> {
    return Promise.resolve([...this.versiones].reverse());
  }

  async guardarSegun(
    decidir: DecidirHorario,
    autor: { id: number; en: Date },
    reservasFueraDeHorario: string[] = [],
  ) {
    const actual = await this.vigente();
    const horario = decidir(actual);
    if (!horario) return { cambio: false, vigente: actual };
    const version = {
      id: this.versiones.length + 1,
      horario,
      guardadoEn: autor.en,
      guardadoPor: `Administración ${autor.id}`,
    };
    this.versiones.push(version);
    this.fueraDeHorario.push(reservasFueraDeHorario);
    return { cambio: true, vigente: version };
  }
}
