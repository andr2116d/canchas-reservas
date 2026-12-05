// La forma de escribir «número» antes de una cifra no cambia el nombre: «N1», «N.º 1», «Nro. 1»,
// «Número 1» y «#1» son 1. La abreviatura va suelta: la «n» de «Sartén 1» no es número.
const ABREVIATURA_DE_NUMERO = /(^|[^\p{L}\p{N}])(?:n|no|nro|num|numero)[\s.º°]*(?=\d)|#\s*(?=\d)/gu;
// El guion y el guion bajo separan palabras como un espacio.
const SEPARADORES = /[\s_-]+/g;
// Los ceros al inicio de un número no lo cambian: «01» y «001» son 1. Un «0» solo se queda.
const CEROS_A_LA_IZQUIERDA = /(?<!\d)0+(?=\d)/g;

/**
 * Forma de un nombre para compararlo y exigir que no se repita: minúsculas, sin tildes, sin
 * espacios ni guiones, sin la abreviatura de número y sin ceros a la izquierda. La ñ es otra
 * letra: «Peña» y «Pena» son distintos; «Cancha 01», «Cancha N.º 1» y «Cancha-1», el mismo.
 */
export function normalizarNombre(texto: string): string {
  return texto
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/ñ/g, 'ñ')
    .replace(/\p{Diacritic}/gu, '')
    .replace(ABREVIATURA_DE_NUMERO, '$1')
    .replace(SEPARADORES, '')
    .replace(CEROS_A_LA_IZQUIERDA, '');
}
