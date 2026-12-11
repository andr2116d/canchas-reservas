import type {
  DecidirTope,
  TopeDeTurnosRepository,
  VersionDelTope,
} from '../../../src/modulos/tope-de-turnos/dominio/tope-de-turnos.repository';

/** Versiones del tope de turnos en memoria, para probar casos de uso sin base de datos. */
export class EnMemoriaTopeDeTurnosRepository implements TopeDeTurnosRepository {
  readonly versiones: VersionDelTope[] = [];

  vigente(): Promise<VersionDelTope | undefined> {
    return Promise.resolve(this.versiones.at(-1));
  }

  async guardarSegun(decidir: DecidirTope, autor: { id: number; en: Date }) {
    const actual = await this.vigente();
    const tope = decidir(actual);
    if (!tope) return { cambio: false, vigente: actual };
    const version = {
      id: this.versiones.length + 1,
      tope,
      guardadoEn: autor.en,
      guardadoPor: `Administración ${autor.id}`,
    };
    this.versiones.push(version);
    return { cambio: true, vigente: version };
  }
}
