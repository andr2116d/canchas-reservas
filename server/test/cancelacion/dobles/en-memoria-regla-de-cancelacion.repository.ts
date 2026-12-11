import type {
  DecidirRegla,
  ReglaDeCancelacionRepository,
  VersionDeLaRegla,
} from '../../../src/modulos/cancelacion/dominio/regla-de-cancelacion.repository';

/** Versiones de la regla de cancelación en memoria para probar casos de uso sin base de datos. */
export class EnMemoriaReglaDeCancelacionRepository implements ReglaDeCancelacionRepository {
  readonly versiones: VersionDeLaRegla[] = [];

  vigente(): Promise<VersionDeLaRegla | undefined> {
    return Promise.resolve(this.versiones.at(-1));
  }

  historial(): Promise<VersionDeLaRegla[]> {
    return Promise.resolve([...this.versiones].reverse());
  }

  async guardarSegun(decidir: DecidirRegla, autor: { id: number; en: Date }) {
    const actual = await this.vigente();
    const regla = decidir(actual);
    if (!regla) return { cambio: false, vigente: actual };
    const version = {
      id: this.versiones.length + 1,
      regla,
      guardadaEn: autor.en,
      guardadaPor: `Administración ${autor.id}`,
    };
    this.versiones.push(version);
    return { cambio: true, vigente: version };
  }
}
