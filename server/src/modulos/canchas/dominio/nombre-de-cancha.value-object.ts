import { normalizarNombre } from '../../../compartido/dominio/normalizar-nombre';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';

const LARGO_MAXIMO = 40;
// Letras (con tildes y ñ), números, espacios y signos que suelen llevar los nombres de canchas.
const PERMITIDOS = /^[\p{L}\p{N} .\-#'()º]+$/u;
const UN_PERMITIDO = /^[\p{L}\p{N} .\-#'()º]$/u;

/** Los signos que no se aceptan, sin repetir y en el orden en que aparecen: «<», «>» ni «/». */
function signosNoPermitidos(texto: string): string {
  const signos = [...new Set(texto)]
    .filter((signo) => !UN_PERMITIDO.test(signo))
    .map((signo) => `«${signo}»`);
  return signos.length === 1
    ? signos[0]
    : `${signos.slice(0, -1).join(', ')} ni ${signos.at(-1)}`;
}

/**
 * Nombre con el que el local identifica una cancha. Dos nombres que solo
 * difieren en mayúsculas, tildes o espacios se consideran el mismo.
 */
export class NombreDeCancha {
  private constructor(readonly valor: string) {}

  static crear(texto: string): NombreDeCancha {
    // El signo de grados se ve igual que el º de «N.º»: se guarda como º para no tener dos nombres iguales a la vista.
    const valor = texto.trim().replace(/\s+/g, ' ').replace(/°/g, 'º');
    if (valor === '')
      throw new ValorInvalidoError('Ingresa el nombre de la cancha.');
    if (valor.length > LARGO_MAXIMO)
      throw new ValorInvalidoError(
        `Usa como máximo ${LARGO_MAXIMO} caracteres.`,
      );
    if (!PERMITIDOS.test(valor))
      throw new ValorInvalidoError(
        `No se puede usar ${signosNoPermitidos(valor)}. Usa solo letras, números, espacios y los signos . - # ' ( ) y el º de «N.º».`,
      );
    return new NombreDeCancha(valor);
  }

  /** Forma para comparar y exigir que no se repita. */
  get normalizado(): string {
    return normalizarNombre(this.valor);
  }
}
