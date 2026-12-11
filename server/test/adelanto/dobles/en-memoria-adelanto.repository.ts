import type {
  AdelantoRepository,
  DecidirAdelanto,
  VersionDelAdelanto,
} from '../../../src/modulos/adelanto/dominio/adelanto.repository';

/** Versiones del adelanto mínimo en memoria para probar casos de uso sin base de datos. */
export class EnMemoriaAdelantoRepository implements AdelantoRepository {
  readonly versiones: VersionDelAdelanto[] = [];

  vigente(): Promise<VersionDelAdelanto | undefined> {
    return Promise.resolve(this.versiones.at(-1));
  }

  historial(): Promise<VersionDelAdelanto[]> {
    return Promise.resolve([...this.versiones].reverse());
  }

  async guardarSegun(
    decidir: DecidirAdelanto,
    autor: { id: number; en: Date },
  ) {
    const actual = await this.vigente();
    const porcentaje = decidir(actual);
    if (!porcentaje) return { cambio: false, vigente: actual };
    const version = {
      id: this.versiones.length + 1,
      porcentaje,
      guardadoEn: autor.en,
      guardadoPor: `Administración ${autor.id}`,
    };
    this.versiones.push(version);
    return { cambio: true, vigente: version };
  }
}
