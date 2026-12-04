import { leerTextoDelLocal } from '../../../compartido/dominio/texto-del-local';

/** Calle y número del local; el distrito va aparte. */
export class Direccion {
  private constructor(readonly texto: string) {}

  static crear(texto: string): Direccion {
    return new Direccion(
      leerTextoDelLocal(texto, {
        nombre: 'la dirección',
        minimo: 5,
        maximo: 150,
        signos: '.,#°º-/',
      }),
    );
  }
}
