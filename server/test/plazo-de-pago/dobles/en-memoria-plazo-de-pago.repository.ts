import type {
  DecidirPlazo,
  PlazoDePagoRepository,
  VersionDelPlazo,
} from '../../../src/modulos/plazo-de-pago/dominio/plazo-de-pago.repository';

/** Versiones del plazo para pagar en memoria, para probar casos de uso sin base de datos. */
export class EnMemoriaPlazoDePagoRepository implements PlazoDePagoRepository {
  readonly versiones: VersionDelPlazo[] = [];

  vigente(): Promise<VersionDelPlazo | undefined> {
    return Promise.resolve(this.versiones.at(-1));
  }

  historial(): Promise<VersionDelPlazo[]> {
    return Promise.resolve([...this.versiones].reverse());
  }

  async guardarSegun(decidir: DecidirPlazo, autor: { id: number; en: Date }) {
    const actual = await this.vigente();
    const minutos = decidir(actual);
    if (!minutos) return { cambio: false, vigente: actual };
    const version = {
      id: this.versiones.length + 1,
      minutos,
      guardadoEn: autor.en,
      guardadoPor: `Administración ${autor.id}`,
    };
    this.versiones.push(version);
    return { cambio: true, vigente: version };
  }
}
