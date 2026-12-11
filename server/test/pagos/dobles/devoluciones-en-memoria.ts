import type {
  DevolucionEnLinea,
  DevolucionesEnLinea,
  ResultadoDeLaDevolucion,
} from '../../../src/modulos/pagos/aplicacion/devoluciones-en-linea.port';

/** Devoluciones en memoria: cada una se intenta una vez por vuelta, como en la base. */
export class DevolucionesEnMemoria implements DevolucionesEnLinea {
  porPreparar: DevolucionEnLinea[] = [];
  readonly devueltas: string[] = [];
  readonly fallos: string[] = [];
  private pendientes: DevolucionEnLinea[] = [];

  prepararLasDeVencidas(): Promise<void> {
    this.pendientes.push(...this.porPreparar);
    this.porPreparar = [];
    return Promise.resolve();
  }

  async conLaSiguiente(
    hacer: (devolucion: DevolucionEnLinea) => Promise<ResultadoDeLaDevolucion>,
  ): Promise<
    | { devolucion: DevolucionEnLinea; resultado: ResultadoDeLaDevolucion }
    | undefined
  > {
    const devolucion = this.pendientes.shift();
    if (!devolucion) return undefined;
    const resultado = await hacer(devolucion);
    if (resultado.devuelta)
      this.devueltas.push(`${devolucion.id} ${resultado.codigoDeDevolucion}`);
    else this.fallos.push(`${devolucion.id} ${resultado.mensaje}`);
    return { devolucion, resultado };
  }

  reintentarFallida() {
    return Promise.resolve({ tipo: 'NO_ENCONTRADA' as const });
  }
}
