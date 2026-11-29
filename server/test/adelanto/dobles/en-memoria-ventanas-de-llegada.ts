import type {
  VentanasDeLlegada,
  VersionDeVentana,
} from '../../../src/modulos/adelanto/dominio/ventanas-de-llegada.repository';
import {
  type VentanaDeLlegada,
  VENTANA_INICIAL,
} from '../../../src/modulos/adelanto/dominio/ventana-de-llegada';

/** Versiones de la ventana de llegada en memoria para probar el caso de uso sin base de datos. */
export class EnMemoriaVentanasDeLlegada implements VentanasDeLlegada {
  readonly versiones: VersionDeVentana[] = [];

  historial(): Promise<VersionDeVentana[]> {
    return Promise.resolve([...this.versiones].reverse());
  }

  guardar(
    ventana: VentanaDeLlegada,
    guardadoPorId: number,
    guardadoEn: Date,
  ): Promise<boolean> {
    const anterior = this.versiones.at(-1) ?? VENTANA_INICIAL;
    if (
      anterior.minutosAntes === ventana.minutosAntes &&
      anterior.minutosDespues === ventana.minutosDespues
    ) {
      return Promise.resolve(false);
    }
    this.versiones.push({
      ...ventana,
      guardadaEn: guardadoEn,
      guardadaPor: `Administración ${guardadoPorId}`,
    });
    return Promise.resolve(true);
  }
}
