import { leerTextoDelLocal } from '../../../compartido/dominio/texto-del-local';

/** Razón social con la que el local está inscrito en SUNAT. */
export class RazonSocial {
  private constructor(readonly texto: string) {}

  static crear(texto: string): RazonSocial {
    return new RazonSocial(
      leerTextoDelLocal(texto, {
        nombre: 'la razón social',
        minimo: 3,
        maximo: 150,
        signos: '.,&-()/',
      }),
    );
  }
}
