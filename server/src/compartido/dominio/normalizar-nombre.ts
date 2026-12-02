/**
 * Forma de un nombre para compararlo y exigir que no se repita: minúsculas, sin
 * tildes ni espacios. «La Única», «la unica» y «launica» son el mismo nombre.
 */
export function normalizarNombre(texto: string): string {
  return texto
    .replace(/\s+/g, '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('es');
}
