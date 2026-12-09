export const VERIFICADOR_DE_PERSONAS = Symbol('VERIFICADOR_DE_PERSONAS');

/**
 * Desafío de prueba de trabajo que el navegador resuelve antes de un pedido público que se
 * podría automatizar: frena a los bots sin pedir cuenta, imágenes ni datos a terceros.
 */
export interface VerificadorDePersonas {
  /** Un desafío nuevo para el navegador, firmado y con vencimiento. */
  desafio(): Promise<Record<string, unknown>>;

  /** Si la solución es válida, no venció y no se usó antes; desde ahí queda usada. */
  verificar(solucion: string): Promise<boolean>;
}
