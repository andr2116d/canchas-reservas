import type { Correo } from '../dominio/correo.value-object';
import type { Cifrador } from './cifrador.port';

/** Hash con el que se busca y se exige unicidad del correo sin descifrarlo. */
export function hashDeCorreo(correo: Correo, cifrador: Cifrador): string {
  return cifrador.hashParaBuscar(correo.direccion);
}

