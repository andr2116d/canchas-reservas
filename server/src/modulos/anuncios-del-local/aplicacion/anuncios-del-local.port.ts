import type { TurnoParaAnunciar } from '../dominio/anuncios-del-turno';

export const ANUNCIOS_DEL_LOCAL = Symbol('ANUNCIOS_DEL_LOCAL');

/** Una reserva con lo que se dice de ella: el primer nombre del titular y su cancha. */
export interface TurnoConSusDatos extends TurnoParaAnunciar {
  nombre: string;
  cancha: string;
  canchaId: number;
}

/** Las reservas que pueden tener algo que anunciar y el registro de lo que ya se anunció. */
export interface AnunciosDelLocal {
  /** Reservas creadas, con check-in, que empiezan o terminan cerca de ahora. */
  turnosRecientes(ahora: Date): Promise<TurnoConSusDatos[]>;
  /**
   * Toma el anuncio con su clave para decirlo. Devuelve false si ya se dijo, si otro lo está
   * diciendo o si falló demasiadas veces.
   */
  reclamar(clave: string, ahora: Date): Promise<boolean>;
  marcar(
    clave: string,
    resultado: 'ENVIADO' | 'FALLIDO',
    ahora: Date,
  ): Promise<void>;
}
