// «N.º», «Nº», «N°», «No» y «No.» antes de una cifra: todas son la abreviatura de número.
const ABREVIATURA_DE_NUMERO = /n(?:\.?[º°]|o\.?)(?=\d)/g;
// Los ceros al inicio de un número no lo cambian: «01» y «001» son 1. Un «0» solo se queda.
const CEROS_A_LA_IZQUIERDA = /(?<!\d)0+(?=\d)/g;

/**
 * Forma de un nombre para compararlo y exigir que no se repita: minúsculas, sin tildes ni
 * espacios, número escrito de una sola forma y sin ceros a la izquierda. La ñ es otra letra:
 * «Peña» y «Pena» son distintos; «Cancha 01» y «Cancha 1», el mismo.
 */
export function normalizarNombre(texto: string): string {
  return texto
    .replace(/\s+/g, '')
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/ñ/g, 'ñ')
    .replace(/\p{Diacritic}/gu, '')
    .replace(ABREVIATURA_DE_NUMERO, 'nº')
    .replace(CEROS_A_LA_IZQUIERDA, '');
}
