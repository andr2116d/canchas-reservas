import type {
  DecidirVentana,
  VentanasDeLlegada,
  VersionDeVentana,
} from '../../../src/modulos/adelanto/dominio/ventanas-de-llegada.repository';

/** Versiones de la ventana de llegada en memoria para probar el caso de uso sin base de datos. */
export class EnMemoriaVentanasDeLlegada implements VentanasDeLlegada {
  readonly versiones: VersionDeVentana[] = [];

  historial(): Promise<VersionDeVentana[]> {
    return Promise.resolve([...this.versiones].reverse());
  }

  guardarSegun(
    decidir: DecidirVentana,
    autor: { id: number; en: Date },
  ): Promise<boolean> {
    const ultima = this.versiones.at(-1);
    const ventana = decidir(
      ultima && {
        id: ultima.version,
        ventana: {
          minutosAntes: ultima.minutosAntes,
          minutosDespues: ultima.minutosDespues,
        },
      },
    );
    if (!ventana) return Promise.resolve(false);
    this.versiones.push({
      ...ventana,
      version: this.versiones.length + 1,
      guardadaEn: autor.en,
      guardadaPor: `Administración ${autor.id}`,
    });
    return Promise.resolve(true);
  }
}
