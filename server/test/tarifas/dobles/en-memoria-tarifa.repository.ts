import type {
  DecidirTarifa,
  TarifaRepository,
  VersionDeTarifa,
} from '../../../src/modulos/tarifas/dominio/tarifa.repository';
import type { TipoDeCancha } from '../../../src/compartido/dominio/tipo-de-cancha';

/** Versiones de tarifas en memoria para probar casos de uso sin base de datos. */
export class EnMemoriaTarifaRepository implements TarifaRepository {
  readonly versiones: VersionDeTarifa[] = [];

  vigente(tipo: TipoDeCancha): Promise<VersionDeTarifa | undefined> {
    return Promise.resolve(
      this.versiones.filter((v) => v.tarifa.tipo === tipo).at(-1),
    );
  }

  historial(tipo: TipoDeCancha): Promise<VersionDeTarifa[]> {
    return Promise.resolve(
      this.versiones.filter((v) => v.tarifa.tipo === tipo).reverse(),
    );
  }

  async guardarSegun(
    tipo: TipoDeCancha,
    decidir: DecidirTarifa,
    autor: { id: number; en: Date },
  ) {
    const actual = await this.vigente(tipo);
    const tarifa = decidir(actual);
    if (!tarifa) return { cambio: false, vigente: actual };
    const version = {
      id: this.versiones.length + 1,
      tarifa,
      guardadaEn: autor.en,
      guardadaPor: `Administración ${autor.id}`,
    };
    this.versiones.push(version);
    return { cambio: true, vigente: version };
  }
}
