export const CIFRADOR = Symbol('CIFRADOR');

/** Protege los datos personales que se guardan en la base. */
export interface Cifrador {
  /**
   * Cifra el texto. Cada llamada da un resultado distinto. Con un contexto (como
   * `tabla.columna`), el valor solo se descifra en ese mismo contexto.
   */
  cifrar(texto: string, contexto?: string): string;

  /** Recupera el texto original. Falla si el valor fue alterado o es de otro contexto. */
  descifrar(cifrado: string, contexto?: string): string;

  /** Hash determinista para buscar o exigir unicidad sin descifrar. */
  hashParaBuscar(texto: string): string;
}
