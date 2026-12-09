export const ALTAVOZ_DEL_LOCAL = Symbol('ALTAVOZ_DEL_LOCAL');

/** El altavoz del local (un Echo con Alexa) que dice en voz alta lo que pasa en las canchas. */
export interface AltavozDelLocal {
  /** Si está apagado, no se arma ni se guarda ningún anuncio. */
  readonly encendido: boolean;
  /** Dice el texto; si no pudo, lanza un error para reintentarlo. */
  anunciar(texto: string): Promise<void>;
}
