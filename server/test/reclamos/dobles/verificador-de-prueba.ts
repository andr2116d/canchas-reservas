import type { VerificadorDePersonas } from '../../../src/modulos/reclamos/aplicacion/verificador-de-personas.port';

/** Solución que el doble acepta mientras `acepta` sea verdadero. */
export const RESUELTO = 'desafio-resuelto';

/** Verificador del desafío que la prueba controla, sin prueba de trabajo. */
export class VerificadorDePrueba implements VerificadorDePersonas {
  acepta = true;
  readonly verificadas: string[] = [];

  desafio(): Promise<Record<string, unknown>> {
    return Promise.resolve({ desafio: 'de prueba' });
  }

  verificar(solucion: string): Promise<boolean> {
    this.verificadas.push(solucion);
    return Promise.resolve(this.acepta && solucion === RESUELTO);
  }
}
