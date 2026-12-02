// «N.º», «Nº», «N°», «No» y «No.» antes de una cifra: todas son la abreviatura de número.
const ABREVIATURA_DE_NUMERO = /n(?:\.?[º°]|o\.?)(?=\d)/g;

/**
 * Forma de un nombre para compararlo y exigir que no se repita: minúsculas, sin tildes ni
 * espacios, y una sola forma de escribir número. «Cancha N.º 2» y «cancha no2» son el mismo.
 */
export function normalizarNombre(texto: string): string {
  return texto
    .replace(/\s+/g, '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('es')
    .replace(ABREVIATURA_DE_NUMERO, 'nº');
}
