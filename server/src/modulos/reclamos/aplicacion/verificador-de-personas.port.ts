export const VERIFICADOR_DE_PERSONAS = Symbol('VERIFICADOR_DE_PERSONAS');

/**
 * Desafío de prueba de trabajo que el navegador resuelve antes de enviar una hoja sin sesión:
 * frena los envíos automatizados sin pedir cuenta (DS 011-2011-PCM, art. 6) ni datos a terceros.
 */
export interface VerificadorDePersonas {
  /** Un desafío nuevo para el navegador, firmado y con vencimiento. */
  desafio(): Promise<Record<string, unknown>>;

  /** Si la solución es válida, no venció y no se usó antes; desde ahí queda usada. */
  verificar(solucion: string): Promise<boolean>;
}
